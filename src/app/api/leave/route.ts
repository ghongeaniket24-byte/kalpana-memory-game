import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { normalizeRoomCode } from "../../../lib/game";

export const dynamic = "force-dynamic";

/** Remove a player from a room's player list (leaving actually leaves). */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const playerId = String(body.playerId || "");
    const code = normalizeRoomCode(body.code);
    if (!playerId || !code) {
      return NextResponse.json({ ok: false, error: "bad request" }, { status: 400 });
    }
    const store = getStore();
    await store.removePlayer(code, playerId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("leave POST failed", e);
    return NextResponse.json({ ok: false, error: "could not leave" }, { status: 500 });
  }
}
