"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PHOTOS, ROUND_LIMIT_MS, buildBoard, formatTime } from "../lib/game";
import { sound } from "../lib/sound";
import Confetti from "../lib/confetti";

type RoomStatus = "lobby" | "playing" | "ended";
interface Room {
  code: string;
  status: RoomStatus;
  roundId: string | null;
  seed: number;
  startedAt: number;
  endedAt: number | null;
  hostToken: string | null;
}
interface LbEntry {
  rank: number;
  playerId: string;
  name: string;
  moves: number;
  timeMs: number;
}

interface Player {
  playerId: string;
  name: string;
  joinedAt: number;
}

function joinTimeAgo(joinedAt: number): string {
  const secs = Math.max(0, Math.floor((Date.now() - joinedAt) / 1000));
  if (secs < 10) return "just now";
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  return new Date(joinedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const LS_NAME = "kmg-name";
const LS_PID = "kmg-playerId";
// Host tokens are stored per room — one device can host several games.
const hostKey = (code: string) => `kmg-hostToken-${code}`;
// TODO: after deploying your own copy, set this to your deployment URL
// (e.g. https://your-memory-game.vercel.app/) — join links and QR codes use it.
const GAME_URL = "https://your-memory-game.vercel.app/";
const joinUrlFor = (code: string) => `${GAME_URL}?room=${code}`;
const GAME_NAME = "Memory Game";

export default function Home() {
  const [name, setName] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [joined, setJoined] = useState(false);
  const [wantHost, setWantHost] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [hostToken, setHostToken] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [lb, setLb] = useState<LbEntry[]>([]);
  const [finishedCount, setFinishedCount] = useState(0);
  // Last-known player total (from the lobby roster, or the HLEN count that
  // rides along with standings). The room poll stops sending the roster
  // mid-round, so the lobby list alone would go stale.
  const [totalPlayers, setTotalPlayers] = useState(0);
  const shownTotal = totalPlayers || players.length;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [roomMissing, setRoomMissing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [stats, setStats] = useState<{ plays: number; finishes: number; rooms: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const joinUrl = roomCode ? joinUrlFor(roomCode) : GAME_URL;

  // Usage totals for the header line — fetched once, best-effort.
  useEffect(() => {
    fetch("/api/stats", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.plays === "number") {
          setStats({ plays: d.plays, finishes: d.finishes ?? 0, rooms: d.rooms ?? 0 });
        }
      })
      .catch(() => {});
  }, []);

  // Board state (per round)
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [lock, setLock] = useState(false);
  const [moves, setMoves] = useState(0);
  const [caption, setCaption] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [finishedMs, setFinishedMs] = useState<number | null>(null);
  const submittedRef = useRef(false);
  const autoEndPingedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  // Round id whose final standings were already fetched (once per round).
  const endedFetchedRef = useRef("");
  // Previous room status (for start/end jingles) + last ticked second.
  const prevStatusRef = useRef<string | null>(null);
  const lastTickRef = useRef(0);

  const roundId = room?.roundId ?? "";
  const board = useMemo(() => (room && room.status !== "lobby" && room.seed ? buildBoard(room.seed) : []), [room]);

  async function copyLink() {
    sound.unlock();
    sound.click();
    try {
      await navigator.clipboard.writeText(joinUrl);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = joinUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  // ---- polling: ONE merged room-state poll, adaptive to room size ----
  // Upstash free tier caps at 10k commands/day. The old design polled room
  // state every 5s AND the leaderboard every 10s per player — one 4-minute
  // round with 100 players cost ~14k commands, over the whole day's budget.
  // Now a single poll carries the room state, and standings ride along only
  // when they matter (you finished, last minute of the round, or the round
  // just ended). The interval stretches as the room grows, so a 100-200
  // player party stays inside the budget. Polling pauses when the tab is
  // hidden. ----
  // code is passed explicitly — callers know which room they mean, so the
  // interval and the auto-end nudge never poll a stale room.
  const fetchRoom = useCallback(async (code?: string, withResults?: boolean) => {
    if (!code) return;
    try {
      const r = await fetch(`/api/room?code=${encodeURIComponent(code)}${withResults ? "&results=1" : ""}`, { cache: "no-store" });
      const d = await r.json();
      if (d.room) {
        setRoom(d.room);
        setRoomMissing(false);
        // The moment a round ends, grab the final standings right away
        // instead of waiting for the next poll.
        if (d.room.status === "ended" && d.room.roundId && endedFetchedRef.current !== d.room.roundId) {
          endedFetchedRef.current = d.room.roundId;
          if (!withResults) void fetchRoom(code, true);
        }
        // The roster only ever arrives in the lobby — never wipe it mid-round.
        if (d.room.status === "lobby" && d.players) setPlayers(d.players);
        if (typeof d.playerCount === "number") setTotalPlayers(d.playerCount);
        if (d.entries) {
          setLb(d.entries);
          setFinishedCount(d.finished ?? 0);
        }
      } else {
        setRoomMissing(true);
      }
    } catch {
      /* transient network blip — next poll retries */
    }
  }, []);

  // On load: restore name/player id, and if the link carries ?room=CODE,
  // open that room (and restore this room's host token, if we hosted it).
  useEffect(() => {
    setMuted(sound.isMuted());
    const savedName = localStorage.getItem(LS_NAME) || "";
    const savedPid = localStorage.getItem(LS_PID) || "";
    if (savedName) setName(savedName);
    if (savedPid) setPlayerId(savedPid);
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("room") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code) {
      setRoomCode(code);
      setCodeInput(code);
      const savedHost = localStorage.getItem(hostKey(code)) || "";
      if (savedHost) {
        setHostToken(savedHost);
        setIsHost(true);
      }
      fetchRoom(code);
    }
  }, [fetchRoom]);

  // One adaptive poll. The interval grows with the room so a 100-200 player
  // party stays inside the Redis budget; small rooms keep the old 5s feel.
  // Finished players refresh standings at 2x (standings change slowly once
  // you're done); the ended screen heartbeats at 30s just to catch the host
  // starting a new round. The interval effect re-runs when the room object
  // changes, so the tick always reads fresh status — but there is no
  // immediate tick here: join/host/on-load already fetched once, and an
  // immediate tick on every re-run would poll in a tight loop.
  const pollMs = useMemo(() => {
    const n = Math.max(totalPlayers, players.length);
    const base = n > 200 ? 45000 : n > 100 ? 30000 : n > 50 ? 15000 : n > 20 ? 10000 : 5000;
    if (room?.status === "ended") return 30000;
    if (finishedMs !== null) return base * 2;
    return base;
  }, [totalPlayers, players.length, room?.status, finishedMs]);

  useEffect(() => {
    if (!roomCode) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const lastMinute =
        room?.status === "playing" && room.startedAt > 0 &&
        Date.now() - room.startedAt >= ROUND_LIMIT_MS - 60_000;
      const wantResults =
        (room?.status === "ended" && endedFetchedRef.current !== room.roundId) ||
        finishedMs !== null ||
        lastMinute;
      fetchRoom(roomCode, wantResults);
    }, pollMs);
    return () => window.clearInterval(id);
  }, [roomCode, pollMs, fetchRoom, room, finishedMs]);

  // Reset the board whenever a new round starts
  useEffect(() => {
    setFlipped([]);
    setMatched(new Set());
    setLock(false);
    setMoves(0);
    setCaption("");
    setFinishedMs(null);
    submittedRef.current = false;
    autoEndPingedRef.current = false;
    lastTickRef.current = 0;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, [roundId]);

  // Round clock
  useEffect(() => {
    if (!room || room.status !== "playing" || !room.startedAt) {
      setElapsed(0);
      return;
    }
    const tick = () => setElapsed(Date.now() - room.startedAt);
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [room?.status, room?.startedAt]);

  // Nudge the server the moment the 4-minute limit passes, so the round
  // flips to "ended" without waiting for the next room poll.
  useEffect(() => {
    if (!room || room.status !== "playing" || !room.startedAt) return;
    if (elapsed < ROUND_LIMIT_MS || autoEndPingedRef.current) return;
    autoEndPingedRef.current = true;
    fetchRoom(roomCode);
  }, [elapsed, room, roomCode, fetchRoom]);

  const myRank = useMemo(() => lb.find((e) => e.playerId === playerId)?.rank ?? null, [lb, playerId]);

  // Clipboard write with a textarea fallback for older browsers.
  async function copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        return true;
      } catch {
        return false;
      }
    }
  }

  function toggleSound() {
    sound.unlock();
    sound.setMuted(!muted);
    setMuted(!muted);
    if (muted) sound.click();
  }

  // "I finished in X moves, T — can you beat it?" line for sharing.
  async function shareScore() {
    sound.unlock();
    sound.click();
    const rank = myRank ? ` — I came #${myRank}` : "";
    const text = `I finished ${GAME_NAME} in ${moves} moves, ${formatTime(finishedMs ?? elapsed)}${rank} — can you beat it? Play: ${GAME_URL}`;
    if (await copyText(text)) {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    }
  }

  // ---- host lobby analytics (live from the player list) ----
  const lobbyStats = useMemo(() => {
    const now = Date.now();
    return {
      total: players.length,
      justJoined: players.filter((p) => now - p.joinedAt < 60_000).length,
      last5Min: players.filter((p) => now - p.joinedAt < 5 * 60_000).length,
    };
  }, [players]);
  const playersNewestFirst = useMemo(() => [...players].sort((a, b) => b.joinedAt - a.joinedAt), [players]);

  // ---- actions ----
  async function joinGame(codeOverride?: string) {
    sound.unlock();
    sound.click();
    const code = codeOverride ?? roomCode;
    const clean = name.trim();
    if (!clean) {
      setError("Please enter your name");
      return;
    }
    if (!code) {
      setError("Pick a game first — create one or enter a game code");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean, playerId: playerId || undefined, code }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Could not join");
      localStorage.setItem(LS_NAME, clean);
      localStorage.setItem(LS_PID, d.playerId);
      setPlayerId(d.playerId);
      setJoined(true);
      if (wantHost) await claimHost();
      fetchRoom(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join");
    } finally {
      setBusy(false);
    }
  }

  async function claimHost() {
    if (!roomCode) return;
    let token = localStorage.getItem(hostKey(roomCode)) || "";
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(hostKey(roomCode), token);
    }
    setHostToken(token);
    const r = await fetch("/api/room/host", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim", token, code: roomCode }),
    });
    const d = await r.json();
    if (d.ok) {
      setIsHost(true);
      if (d.room) setRoom(d.room);
    } else {
      setError(d.error || "Could not claim host");
    }
  }

  // Create a brand-new game room and join it as host. Every new game starts
  // empty — no players from any other game carry over.
  async function createGame() {
    sound.unlock();
    sound.click();
    const clean = name.trim();
    if (!clean) {
      setError("Please enter your name first");
      return;
    }
    setCreating(true);
    setError("");
    try {
      const token = crypto.randomUUID();
      const r = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Could not create a game");
      const code: string = d.code;
      localStorage.setItem(hostKey(code), token);
      setHostToken(token);
      setIsHost(true);
      setWantHost(false);
      setRoomCode(code);
      setCodeInput(code);
      const url = new URL(window.location.href);
      url.searchParams.set("room", code);
      window.history.replaceState({}, "", url.toString());
      if (d.room) setRoom(d.room);
      await joinGame(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create a game");
    } finally {
      setCreating(false);
    }
  }

  // Join a room by its 6-letter code (from the home screen).
  function joinByCode() {
    sound.unlock();
    sound.click();
    const code = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length !== 6) {
      setError("Enter the 6-letter game code");
      return;
    }
    setRoomCode(code);
    setRoomMissing(false);
    setRoom(null);
    setPlayers([]);
    setTotalPlayers(0);
    const url = new URL(window.location.href);
    url.searchParams.set("room", code);
    window.history.replaceState({}, "", url.toString());
    const savedHost = localStorage.getItem(hostKey(code)) || "";
    if (savedHost) {
      setHostToken(savedHost);
      setIsHost(true);
    } else {
      setHostToken("");
      setIsHost(false);
    }
    fetchRoom(code);
  }

  async function hostAction(action: "start" | "end" | "lobby") {
    sound.unlock();
    sound.click();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/room/host", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, token: hostToken, code: roomCode }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Host action failed");
      if (d.room) setRoom(d.room);
      fetchRoom(roomCode);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Host action failed");
    } finally {
      setBusy(false);
    }
  }

  function flipCard(slot: number) {
    if (!room || room.status !== "playing" || lock) return;
    if (flipped.includes(slot)) return;
    const photoIdx = board[slot];
    if (matched.has(photoIdx)) return;
    sound.unlock();
    sound.flip();
    const next = [...flipped, slot];
    setFlipped(next);
    if (next.length === 2) {
      const [a, b] = next;
      const pairMoves = moves + 1;
      setMoves(pairMoves);
      if (board[a] === board[b]) {
        const nm = new Set(matched);
        nm.add(board[a]);
        setMatched(nm);
        sound.match();
        setCaption(PHOTOS[board[a]].caption);
        setFlipped([]);
        if (nm.size === 8) {
          sound.win();
          submitScore(pairMoves);
        }
      } else {
        sound.mismatch();
        setLock(true);
        const t = window.setTimeout(() => {
          setFlipped([]);
          setLock(false);
        }, 900);
        timersRef.current.push(t);
      }
    }
  }

  async function submitScore(finalMoves: number) {
    if (submittedRef.current || !room || !room.startedAt) return;
    submittedRef.current = true;
    const timeMs = Date.now() - room.startedAt;
    setFinishedMs(timeMs);
    try {
      await fetch("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId, roundId, moves: finalMoves, timeMs, code: roomCode }),
      });
      fetchRoom(roomCode, true); // refresh standings right after finishing
    } catch {
      /* score submit failed — leaderboard poll will show the gap; host sees it */
    }
  }

  // Leaving removes you from THIS room's player list and takes you back to
  // the home screen, where you can create or join a different game. Your
  // name stays saved so the next game prefills it.
  async function leave() {
    sound.unlock();
    sound.click();
    if (playerId && roomCode) {
      try {
        await fetch("/api/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playerId, code: roomCode }),
        });
      } catch {
        /* best effort — local state still resets */
      }
    }
    localStorage.removeItem(LS_PID);
    setPlayerId("");
    setJoined(false);
    setRoomCode("");
    setCodeInput("");
    setRoomMissing(false);
    setRoom(null);
    setPlayers([]);
    setTotalPlayers(0);
    setLb([]);
    setFinishedCount(0);
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.pathname);
  }

  const playing = room?.status === "playing";
  const finishedSelf = matched.size === 8;
  const timeLeftMs = playing ? Math.max(0, ROUND_LIMIT_MS - elapsed) : 0;
  const timeDisplay =
    finishedSelf && finishedMs !== null ? formatTime(finishedMs) : formatTime(timeLeftMs);
  const timeLabel =
    finishedSelf && finishedMs !== null ? "your time" : playing ? "left" : "time's up";
  const timeUrgent = playing && !finishedSelf && timeLeftMs <= 30_000;

  // Retro jingles on round start / round end (driven by the room poll).
  useEffect(() => {
    const s = room?.status ?? null;
    if (s === "playing" && prevStatusRef.current !== "playing") sound.start();
    if (s === "ended" && prevStatusRef.current === "playing") sound.roundEnd();
    prevStatusRef.current = s;
  }, [room?.status]);

  // Countdown tick in the last 10 seconds of a round.
  useEffect(() => {
    if (!playing || finishedSelf || timeLeftMs > 10_000 || timeLeftMs <= 0) return;
    const s = Math.ceil(timeLeftMs / 1000);
    if (s !== lastTickRef.current) {
      lastTickRef.current = s;
      sound.tick();
    }
  }, [elapsed, playing, finishedSelf, timeLeftMs]);

  return (
    <div className="wrap">
      <header>
        <div className="flower">🌼</div>
        <h1>Memory Game</h1>
        <p>A multiplayer memory game — solo or with friends, 4-minute rounds</p>
        {stats && (
          <p className="muted">
            {stats.plays} {stats.plays === 1 ? "play" : "plays"} · {stats.finishes} finished ·{" "}
            {stats.rooms} {stats.rooms === 1 ? "game" : "games"} hosted
          </p>
        )}
        <button className="sound-toggle" onClick={toggleSound}>
          {muted ? "🔇 Sound off" : "🔊 Sound on"}
        </button>
      </header>

      {!roomCode && !joined && (
        <div className="card-panel">
          <h2>Start a game</h2>
          <p className="muted">
            Every game is its own room with its own players — create a new one to host,
            or join a friend&apos;s game with their 6-letter code. A new game always
            starts with an empty player list.
          </p>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createGame()}
          />
          <button className="btn btn-primary" onClick={createGame} disabled={creating || busy}>
            {creating ? "Creating…" : "🎮 Create a new game (I'm the host)"}
          </button>
          <p className="muted center">or join a game with its code</p>
          <input
            type="text"
            placeholder="6-letter game code"
            value={codeInput}
            maxLength={6}
            style={{ textTransform: "uppercase" }}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && joinByCode()}
          />
          <button className="btn btn-ghost" onClick={joinByCode}>
            Join with code
          </button>
          <p className="muted center">or play on your own</p>
          <a className="btn btn-ghost" href="/solo">
            🧩 Play solo
          </a>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {roomCode && !joined && roomMissing && (
        <div className="card-panel center">
          <h2>Game not found</h2>
          <p className="muted">
            There is no game with code {roomCode} — check the code, or start a new game instead.
          </p>
          <button className="btn btn-primary" onClick={leave}>
            Create or join another game
          </button>
        </div>
      )}

      {roomCode && !joined && !roomMissing && (
        <div className="card-panel">
          <h2>Join game {roomCode}</h2>
          <p className="muted">
            Everyone plays the same board at the same time. Fewest moves wins — fastest time breaks ties.
            You have 4 minutes — when time runs out, the round ends and the winners are shown.
            No sign-in, just your name.
          </p>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && joinGame()}
          />
          <button className="btn btn-primary" onClick={() => joinGame()} disabled={busy}>
            {busy ? "Joining…" : "Join the game"}
          </button>
          <button className="btn btn-ghost" onClick={() => setWantHost((v) => !v)}>
            {wantHost ? "✓ I am the host" : "I'm the host"}
          </button>
          <button className="btn btn-ghost" onClick={leave}>
            ← Back to all games
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {joined && room && room.status === "lobby" && isHost && (
        <div className="card-panel">
          <h2>
            Host lobby <span className="host-badge">HOST</span>
          </h2>
          <p className="muted">
            You&apos;re the host. Players join from the party link — this list updates live as they come in.
            Start the round when everyone&apos;s here. Rounds last 4 minutes and end on their own.
          </p>
          <div className="share-box">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(joinUrl)}`}
              alt="QR code to join this game"
              className="share-qr"
              width={120}
              height={120}
            />
            <div className="share-text">
              <b>Share the game — code {roomCode}</b>
              <span className="muted">
                Guests scan the code or open the link — they land straight in your game, not anyone
                else&apos;s. They can join any time before you start the round.
              </span>
              <div className="share-link-row">
                <span className="share-link">{joinUrl}</span>
                <button className="btn btn-ghost" onClick={copyLink}>
                  {copied ? "✓ Copied" : "Copy link"}
                </button>
              </div>
            </div>
          </div>
          <div className="stat-row">
            <div className="stat">
              <b>{lobbyStats.total}</b>
              <span>joined</span>
            </div>
            <div className="stat">
              <b>{lobbyStats.justJoined}</b>
              <span>just joined</span>
            </div>
            <div className="stat">
              <b>{lobbyStats.last5Min}</b>
              <span>in last 5 min</span>
            </div>
          </div>
          {playersNewestFirst.length === 0 ? (
            <p className="muted center">Nobody has joined yet — share the game link with the party.</p>
          ) : (
            <div className="player-list">
              {playersNewestFirst.map((p) => (
                <div key={p.playerId} className="player-row">
                  <span className="player-name">{p.name}</span>
                  {Date.now() - p.joinedAt < 60_000 && <span className="new-badge">NEW</span>}
                  <span className="player-time">{joinTimeAgo(p.joinedAt)}</span>
                </div>
              ))}
            </div>
          )}
          <button className="btn btn-primary" onClick={() => hostAction("start")} disabled={busy}>
            ▶ Start the round{players.length > 0 ? ` for ${players.length} ${players.length === 1 ? "player" : "players"}` : ""}
          </button>
          <button className="btn btn-ghost" onClick={leave}>
            Leave
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {joined && room && room.status === "lobby" && !isHost && (
        <div className="card-panel center">
          <h2>Waiting for the host to start…</h2>
          <p className="muted">
            {players.length} {players.length === 1 ? "player" : "players"} in the room. When the host taps Start,
            everyone gets the same board at the same moment.
          </p>
          <div>
            {players.map((p) => (
              <span key={p.playerId} className="chip">
                {p.name}
              </span>
            ))}
          </div>
          <p className="muted">Sit tight — the round begins together.</p>
          <button className="btn btn-ghost" onClick={leave}>
            Leave
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {joined && room && room.status !== "lobby" && (
        <>
          <div className="stat-row">
            <div className="stat">
              <b>{moves}</b>
              <span>moves</span>
            </div>
            <div className={`stat${timeUrgent ? " danger" : ""}`}>
              <b>{timeDisplay}</b>
              <span>{timeLabel}</span>
            </div>
            <div className="stat">
              <b>{matched.size}/8</b>
              <span>pairs</span>
            </div>
            <div className="stat">
              <b>{finishedCount}</b>
              <span>finished</span>
            </div>
          </div>

          {finishedSelf && playing && (
            <div className="card-panel center">
              <Confetti />
              <div className="big-emoji">🎉</div>
              <h2>You finished!</h2>
              <p className="muted">
                {moves} moves in {formatTime(finishedMs ?? elapsed)}
                {myRank ? ` — you are #${myRank} on the leaderboard right now.` : "."}
              </p>
              <button className="btn btn-ghost" onClick={shareScore}>
                {shareCopied ? "✓ Score copied!" : "📣 Share my score"}
              </button>
            </div>
          )}

          {room.status === "ended" && (
            <div className="card-panel center">
              <Confetti />
              <div className="big-emoji">🏆</div>
              <h2>Round over — here are the winners!</h2>
              {lb.length > 0 ? (
                <div className="podium">
                  {lb[1] && (
                    <div className="place">
                      <div className="medal">🥈</div>
                      <div className="pname">{lb[1].name}</div>
                      <div className="pscore">
                        {lb[1].moves} moves • {formatTime(lb[1].timeMs)}
                      </div>
                    </div>
                  )}
                  {lb[0] && (
                    <div className="place first">
                      <div className="medal">🥇</div>
                      <div className="pname">{lb[0].name}</div>
                      <div className="pscore">
                        {lb[0].moves} moves • {formatTime(lb[0].timeMs)}
                      </div>
                    </div>
                  )}
                  {lb[2] && (
                    <div className="place">
                      <div className="medal">🥉</div>
                      <div className="pname">{lb[2].name}</div>
                      <div className="pscore">
                        {lb[2].moves} moves • {formatTime(lb[2].timeMs)}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="muted">Nobody finished this round.</p>
              )}
              {finishedSelf && (
                <button className="btn btn-ghost" onClick={shareScore}>
                  {shareCopied ? "✓ Score copied!" : "📣 Share my score"}
                </button>
              )}
            </div>
          )}

          <div className="board">
            {board.map((photoIdx, slot) => {
              const isFlipped = flipped.includes(slot) || matched.has(photoIdx);
              return (
                <button
                  key={slot}
                  className={`card${matched.has(photoIdx) ? " matched" : ""}${isFlipped ? " flipped" : ""}`}
                  onClick={() => flipCard(slot)}
                  disabled={!playing || finishedSelf}
                  aria-label={isFlipped ? PHOTOS[photoIdx].caption : "Hidden card"}
                >
                  <span className="card-inner">
                    <span className="card-face card-front">❀</span>
                    <span className="card-face card-back">
                      <img src={PHOTOS[photoIdx].src} alt={PHOTOS[photoIdx].caption} />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="caption">{caption || "Tap two cards to find a matching pair"}</p>

          {isHost && (
            <div className="card-panel">
              <h2>
                Host controls <span className="host-badge">HOST</span>
              </h2>
              <p className="muted">
                {shownTotal} joined • {finishedCount} finished
                {lb[0] ? ` • best so far: ${lb[0].name} — ${lb[0].moves} moves` : ""}
              </p>
              {playing && (
                <button className="btn btn-danger" onClick={() => hostAction("end")} disabled={busy}>
                  ■ End the round &amp; show winners
                </button>
              )}
              {room.status === "ended" && (
                <button className="btn btn-primary" onClick={() => hostAction("lobby")} disabled={busy}>
                  ↻ New round (back to lobby)
                </button>
              )}
              {error && <p className="error">{error}</p>}
            </div>
          )}

          <div className="card-panel">
            <h2>🏅 Live leaderboard</h2>
            <p className="muted">
              {finishedCount} finished • {shownTotal} players • Fewest moves wins, fastest time breaks ties
            </p>
            {lb.length === 0 ? (
              <p className="muted">No finishers yet — be the first!</p>
            ) : (
              <table className="lb">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Player</th>
                    <th className="num">Moves</th>
                    <th className="num">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {lb.map((e) => (
                    <tr key={e.playerId} className={e.playerId === playerId ? "me" : ""}>
                      <td>{e.rank}</td>
                      <td>{e.name}</td>
                      <td className="num">{e.moves}</td>
                      <td className="num">{formatTime(e.timeMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="muted center" style={{ marginTop: 12 }}>
              Playing as {name} • <button className="btn btn-ghost" style={{ display: "inline", width: "auto", padding: "0 6px" }} onClick={leave}>Leave</button>
            </p>
          </div>
        </>
      )}

      {joined && !room && (
        <div className="card-panel center">
          <p className="muted">Loading the room…</p>
        </div>
      )}
    </div>
  );
}
