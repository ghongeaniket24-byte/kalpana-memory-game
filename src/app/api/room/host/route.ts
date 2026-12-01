import { NextResponse } from "next/server";
import { getStore, RoomState } from "../../../../lib/store";
import { normalizeRoomCode } from "../../../../lib/game";

export const dynamic = "force-dynamic";

function newRoom(code: string): RoomState {
  return { code, status: "lobby", roundId: null, seed: 0, startedAt: 0, endedAt: null, hostToken: null };
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const token = String(body.token || "");
    const code = normalizeRoomCode(body.code);
    if (!code) {
      return NextResponse.json({ ok: false, error: "missing game code" }, { status: 400 });
    }
    if (!token || token.length < 8) {
      return NextResponse.json({ ok: false, error: "missing host token" }, { status: 400 });
    }
    const store = getStore();
    let room = await store.getRoom(code);
    if (!room) {
      return NextResponse.json({ ok: false, error: "game not found — check the code" }, { status: 404 });
    }

    if (action === "claim") {
      if (room.hostToken && room.hostToken !== token) {
        return NextResponse.json({ ok: false, error: "A host is already claimed for this game" }, { status: 409 });
      }
      room.hostToken = token;
      await store.setRoom(code, room);
      return NextResponse.json({ ok: true, host: true, room });
    }

    if (room.hostToken !== token) {
      return NextResponse.json({ ok: false, error: "not the host" }, { status: 403 });
    }

    if (action === "start") {
      const roundId = crypto.randomUUID();
      const seed = Math.floor(Math.random() * 2147483647);
      room = { ...room, status: "playing", roundId, seed, startedAt: Date.now(), endedAt: null };
      await store.setRoom(code, room);
      return NextResponse.json({ ok: true, room });
    }

    if (action === "end") {
      if (room.status !== "playing") {
        return NextResponse.json({ ok: false, error: "no round in progress" }, { status: 409 });
      }
      room = { ...room, status: "ended", endedAt: Date.now() };
      await store.setRoom(code, room);
      return NextResponse.json({ ok: true, room });
    }

    if (action === "lobby") {
      room = { ...room, status: "lobby", roundId: null, seed: 0, startedAt: 0, endedAt: null };
      await store.setRoom(code, room);
      return NextResponse.json({ ok: true, room });
    }

    return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
  } catch (e) {
    console.error("host POST failed", e);
    return NextResponse.json({ ok: false, error: "host action failed" }, { status: 500 });
  }
}
