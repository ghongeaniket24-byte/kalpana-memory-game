import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { normalizeRoomCode } from "../../../lib/game";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim().slice(0, 30);
    if (!name) {
      return NextResponse.json({ ok: false, error: "Please enter your name" }, { status: 400 });
    }
    const code = normalizeRoomCode(body.code);
    if (!code) {
      return NextResponse.json({ ok: false, error: "missing game code" }, { status: 400 });
    }
    let playerId = String(body.playerId || "");
    const store = getStore();
    const room = await store.getRoom(code);
    if (!room) {
      return NextResponse.json({ ok: false, error: "game not found — check the code" }, { status: 404 });
    }
    if (playerId) {
      const existing = await store.getPlayer(code, playerId);
      if (existing) {
        // Same device re-joining (e.g. new round): keep the id, update the name.
        await store.upsertPlayer(code, { ...existing, name });
        return NextResponse.json({ ok: true, playerId, name });
      }
    }
    playerId = crypto.randomUUID();
    await store.upsertPlayer(code, { playerId, name, joinedAt: Date.now() });
    // Usage: a new player joining counts as one play. Stats are
    // best-effort — never let them break joining.
    try { await store.incrStat("plays"); } catch { /* ignore */ }
    return NextResponse.json({ ok: true, playerId, name });
  } catch (e) {
    console.error("join POST failed", e);
    return NextResponse.json({ ok: false, error: "could not join" }, { status: 500 });
  }
}
