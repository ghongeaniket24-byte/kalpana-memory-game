"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PHOTOS, PAIRS_PER_ROUND, buildBoard, formatTime } from "../../lib/game";
import { sound } from "../../lib/sound";
import Confetti from "../../lib/confetti";

// Solo mode: one player, one board, against the clock. Each new game draws
// a different 8 photos from the whole pool, so repeat plays never repeat.
// Best scores live on this device only, under the same key the old solo
// game used, so earlier solo scores carry over.
const STORAGE_KEY = "memory-game-scores";
// TODO: after deploying your own copy, set this to your deployment URL.
const GAME_URL = "https://your-memory-game.vercel.app/";
const GAME_NAME = "Memory Game";

interface Score {
  moves: number;
  seconds: number;
  date: string;
}

function loadScores(): Score[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function bestIndexOf(list: Score[]): number {
  let bi = -1;
  for (let i = 0; i < list.length; i++) {
    if (
      bi < 0 ||
      list[i].moves < list[bi].moves ||
      (list[i].moves === list[bi].moves && list[i].seconds < list[bi].seconds)
    ) {
      bi = i;
    }
  }
  return bi;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

// Report a solo start/finish to the usage counter — fire-and-forget,
// never block the game on it.
function reportStat(event: "solo_start" | "solo_finish") {
  fetch("/api/stats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

export default function Solo() {
  const [seed, setSeed] = useState(() => randomSeed());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [lock, setLock] = useState(false);
  const [moves, setMoves] = useState(0);
  const [caption, setCaption] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [timerStarted, setTimerStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [scores, setScores] = useState<Score[]>([]);
  const [showScores, setShowScores] = useState(false);
  const [clearArmed, setClearArmed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const timersRef = useRef<number[]>([]);

  const board = useMemo(() => buildBoard(seed), [seed]);
  const finishedSelf = matched.size === PAIRS_PER_ROUND;
  const bestIdx = useMemo(() => bestIndexOf(scores), [scores]);

  useEffect(() => {
    setScores(loadScores());
    setMuted(sound.isMuted());
    reportStat("solo_start");
    // Preload the pool so flips never wait on the network.
    PHOTOS.forEach((p) => {
      const im = new Image();
      im.src = p.src;
    });
  }, []);

  // Clock runs from the first flip until the last pair is found.
  useEffect(() => {
    if (!timerStarted || finished) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerStarted, finished]);

  function newGame() {
    sound.unlock();
    sound.click();
    sound.start();
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setFlipped([]);
    setMatched(new Set());
    setLock(false);
    setMoves(0);
    setCaption("");
    setSeconds(0);
    setTimerStarted(false);
    setFinished(false);
    setSeed(randomSeed());
    reportStat("solo_start");
  }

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

  async function shareScore() {
    sound.unlock();
    sound.click();
    const text = `I finished ${GAME_NAME} (solo) in ${moves} moves, ${formatTime(seconds * 1000)} — can you beat it? Play: ${GAME_URL}`;
    if (await copyText(text)) {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    }
  }

  function recordScore(finalMoves: number, finalSeconds: number) {
    const list = loadScores();
    list.push({ moves: finalMoves, seconds: finalSeconds, date: new Date().toISOString() });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* storage unavailable — scores just won't persist */
    }
    setScores(list);
  }

  function flipCard(slot: number) {
    if (lock || finished) return;
    if (flipped.includes(slot)) return;
    const photoIdx = board[slot];
    if (matched.has(photoIdx)) return;
    sound.unlock();
    sound.flip();
    if (!timerStarted) setTimerStarted(true);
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
        if (nm.size === PAIRS_PER_ROUND) {
          setFinished(true);
          sound.win();
          recordScore(pairMoves, seconds);
          reportStat("solo_finish");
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

  function clearScores() {
    if (!clearArmed) {
      setClearArmed(true);
      window.setTimeout(() => setClearArmed(false), 3500);
      return;
    }
    setClearArmed(false);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    } catch {
      /* ignore */
    }
    setScores([]);
  }

  return (
    <div className="wrap">
      <header>
        <div className="flower">🌼</div>
        <h1>Memory Game</h1>
        <p>Solo mode • Play on your own, against the clock</p>
        <button className="sound-toggle" onClick={toggleSound}>
          {muted ? "🔇 Sound off" : "🔊 Sound on"}
        </button>
      </header>

      <div className="card-panel center">
        <h2>
          Solo mode <span className="host-badge">SOLO</span>
        </h2>
        <p className="muted">
          Just you, the board, and the clock. Every new game draws a different {PAIRS_PER_ROUND}{" "}
          photos from the whole collection of {PHOTOS.length} — so no two games are alike.
          Fewest moves wins; your best scores stay on this device.
        </p>
        <a className="btn btn-ghost" href="/">
          ← Play with friends (multiplayer)
        </a>
      </div>

      <div className="stat-row">
        <div className="stat">
          <b>{moves}</b>
          <span>moves</span>
        </div>
        <div className="stat">
          <b>{formatTime(seconds * 1000)}</b>
          <span>time</span>
        </div>
        <div className="stat">
          <b>
            {matched.size}/{PAIRS_PER_ROUND}
          </b>
          <span>pairs</span>
        </div>
        <div className="stat">
          <b>{scores.length}</b>
          <span>games played</span>
        </div>
      </div>

      {finished && (
        <div className="card-panel center">
          <Confetti />
          <div className="big-emoji">🎉</div>
          <h2>You finished!</h2>
          <p className="muted">
            {moves} moves in {formatTime(seconds * 1000)}
            {bestIdx >= 0 && scores[bestIdx]?.moves === moves && scores[bestIdx]?.seconds === seconds
              ? " — that's your best yet!"
              : "."}
          </p>
          <button className="btn btn-primary" onClick={newGame}>
            ↻ Play again — new photos
          </button>
          <button className="btn btn-ghost" onClick={shareScore}>
            {shareCopied ? "✓ Score copied!" : "📣 Share my score"}
          </button>
          <button className="btn btn-ghost" onClick={() => setShowScores((v) => !v)}>
            {showScores ? "Hide my scores" : "My scores"}
          </button>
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
              disabled={finished}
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

      <div className="card-panel center">
        <button className="btn btn-primary" onClick={newGame}>
          ↻ New game — new photos
        </button>
        <button className="btn btn-ghost" onClick={() => setShowScores((v) => !v)}>
          {showScores ? "Hide my scores" : "My scores"}
        </button>
        {showScores && (
          <>
            {scores.length === 0 ? (
              <p className="muted">No finished games yet — your scores will show up here.</p>
            ) : (
              <div className="player-list">
                {[...scores].reverse().map((s, i) => {
                  const idx = scores.length - 1 - i;
                  return (
                    <div key={`${s.date}-${idx}`} className="player-row">
                      <span className="player-name">
                        {s.moves} moves · {formatTime(s.seconds * 1000)}
                        {idx === bestIdx && <span className="new-badge">BEST</span>}
                      </span>
                      <span className="player-time">
                        {new Date(s.date).toLocaleDateString([], { month: "short", day: "numeric" })}{" "}
                        {new Date(s.date).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {scores.length > 0 && (
              <button className="btn btn-ghost" onClick={clearScores}>
                {clearArmed ? "Tap again to clear all scores" : "Clear scores"}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
