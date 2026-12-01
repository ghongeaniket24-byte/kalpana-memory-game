import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { ROUND_LIMIT_MS } from "../../../lib/game";

export const dynamic = "force-dynamic";

/**
 * Merged room-state poll — the client's only poll.
 *
 * One request carries everything the client needs for its current phase,
 * so the client never runs two polls at once:
 *   - lobby: room + full player roster (2 Redis commands: GET + HGETALL)
 *   - playing / ended, results=0: just the room (1 command: GET)
 *   - playing / ended, results=1: room + standings + player count
 *     (3 commands: GET + HGETALL results + HLEN players)
 *
 * The client asks for results only when standings matter — the player
 * finished, the last minute of the round, or the round just ended — and
 * its interval stretches as the room grows. That keeps a 100-200 player
 * party inside the Upstash free tier (10k commands/day) where the old
 * design (room every 5s + leaderboard every 10s per player) cost ~14k
 * commands for a single 4-minute round with 100 players.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code") || "";
    if (!code) {
      return NextResponse.json({ error: "room code required" }, { status: 400 });
    }
    const wantResults = url.searchParams.get("results") === "1";
    const store = getStore();
    let room = await store.getRoom(code);
    // Auto-end: a round lasts at most 4 minutes. Every player polls this
    // endpoint, so the first poll past the deadline flips the round to
    // "ended" — no host tap needed, and no extra requests.
    if (
      room &&
      room.status === "playing" &&
      room.startedAt > 0 &&
      Date.now() - room.startedAt >= ROUND_LIMIT_MS
    ) {
      room = { ...room, status: "ended", endedAt: Date.now() };
      await store.setRoom(code, room);
    }
    if (!room) {
      return NextResponse.json({ room: null, playerCount: 0, players: [] });
    }
    // Lobby: the roster is the point — return it.
    if (room.status === "lobby") {
      const players = await store.getPlayers(code);
      return NextResponse.json({ room, playerCount: players.length, players });
    }
    // Playing / ended: standings ride along only when asked for.
    if (wantResults && room.roundId) {
      const { results, totalPlayers } = await store.getResultsAndCount(room.roundId, code);
      const entries = [...results]
        .sort((a, b) => (a.moves - b.moves) || (a.timeMs - b.timeMs))
        .map((s, i) => ({ rank: i + 1, playerId: s.playerId, name: s.name, moves: s.moves, timeMs: s.timeMs }));
      return NextResponse.json({
        room,
        playerCount: totalPlayers,
        players: [],
        entries,
        finished: results.length,
        totalPlayers,
      });
    }
    return NextResponse.json({ room, playerCount: null, players: [] });
  } catch (e) {
    console.error("room GET failed", e);
    return NextResponse.json({ error: "room unavailable" }, { status: 500 });
  }
}
