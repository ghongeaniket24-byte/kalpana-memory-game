import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { ROUND_LIMIT_MS, normalizeRoomCode } from "../../../lib/game";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const playerId = String(body.playerId || "");
    const roundId = String(body.roundId || "");
    const moves = Number(body.moves);
    const timeMs = Number(body.timeMs);
    const code = normalizeRoomCode(body.code);
    if (!playerId || !roundId || !code || !Number.isFinite(moves) || !Number.isFinite(timeMs)) {
      return NextResponse.json({ ok: false, error: "bad score" }, { status: 400 });
    }
    if (moves < 8 || moves > 500 || timeMs < 0 || timeMs > ROUND_LIMIT_MS) {
      return NextResponse.json({ ok: false, error: "score out of range" }, { status: 400 });
    }
    const store = getStore();
    const room = await store.getRoom(code);
    if (!room || room.status !== "playing" || room.roundId !== roundId) {
      return NextResponse.json({ ok: false, accepted: false, error: "round is not in progress" }, { status: 409 });
    }
    const player = await store.getPlayer(code, playerId);
    if (!player) {
      return NextResponse.json({ ok: false, error: "unknown player" }, { status: 404 });
    }
    const stored = await store.submitScore(roundId, {
      playerId,
      name: player.name,
      moves,
      timeMs,
      finishedAt: Date.now(),
    });
    if (stored) {
      try { await store.incrStat("finishes"); } catch { /* ignore */ }
    }
    return NextResponse.json({ ok: true, accepted: stored });
  } catch (e) {
    console.error("score POST failed", e);
    return NextResponse.json({ ok: false, error: "could not save score" }, { status: 500 });
  }
}
