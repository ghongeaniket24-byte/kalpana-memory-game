import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { generateRoomCode } from "../../../lib/game";

export const dynamic = "force-dynamic";

/**
 * Create a brand-new game room. Anyone can host their own game: the
 * creator becomes that room's host and gets a 6-letter code to share.
 * Rooms are fully independent — own host, players, rounds, leaderboard.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || "");
    if (!token || token.length < 8) {
      return NextResponse.json({ ok: false, error: "missing host token" }, { status: 400 });
    }
    const store = getStore();
    let code = "";
    for (let i = 0; i < 10; i++) {
      code = generateRoomCode();
      if (!(await store.getRoom(code))) break;
      code = "";
    }
    if (!code) {
      return NextResponse.json({ ok: false, error: "could not create a game, try again" }, { status: 500 });
    }
    const room = {
      code,
      status: "lobby" as const,
      roundId: null,
      seed: 0,
      startedAt: 0,
      endedAt: null,
      hostToken: token,
    };
    await store.setRoom(code, room);
    try { await store.incrStat("rooms"); } catch { /* ignore */ }
    const origin = new URL(req.url).origin;
    return NextResponse.json({ ok: true, code, room, joinUrl: `${origin}/?room=${code}` });
  } catch (e) {
    console.error("rooms POST failed", e);
    return NextResponse.json({ ok: false, error: "could not create a game" }, { status: 500 });
  }
}
