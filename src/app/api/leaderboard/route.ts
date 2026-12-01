import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code") || "";
    const store = getStore();
    const room = code ? await store.getRoom(code) : null;
    const roundId = url.searchParams.get("roundId") || room?.roundId || "";
    if (!roundId) {
      return NextResponse.json({ roundId: "", status: room?.status ?? "lobby", entries: [], finished: 0, totalPlayers: 0 });
    }
    const results = await store.getResults(roundId);
    const players = code ? await store.getPlayers(code) : [];
    const entries = [...results]
      .sort((a, b) => (a.moves - b.moves) || (a.timeMs - b.timeMs))
      .map((s, i) => ({ rank: i + 1, playerId: s.playerId, name: s.name, moves: s.moves, timeMs: s.timeMs }));
    return NextResponse.json({
      roundId,
      status: room?.status ?? "lobby",
      entries,
      finished: results.length,
      totalPlayers: players.length,
    });
  } catch (e) {
    console.error("leaderboard GET failed", e);
    return NextResponse.json({ error: "leaderboard unavailable" }, { status: 500 });
  }
}
