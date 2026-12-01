import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

// Public usage counters: how many people have played.
// GET returns { plays, finishes, rooms }.
// POST accepts { event: "solo_start" | "solo_finish" } — the solo page
// reports its own starts/finishes. Multiplayer joins, finishes and room
// creation are counted server-side in their own routes, so a client can
// never inflate those. Counters start at 0 when first deployed; earlier
// plays (before this endpoint existed) are not counted retroactively.
export async function GET() {
  try {
    const stats = await getStore().getStats();
    return NextResponse.json({ ok: true, ...stats });
  } catch (e) {
    console.error("stats GET failed", e);
    return NextResponse.json({ ok: false, plays: 0, finishes: 0, rooms: 0 }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const event = String(body.event || "");
    const store = getStore();
    if (event === "solo_start") await store.incrStat("plays");
    else if (event === "solo_finish") await store.incrStat("finishes");
    else return NextResponse.json({ ok: false, error: "unknown event" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("stats POST failed", e);
    return NextResponse.json({ ok: false, error: "could not record" }, { status: 500 });
  }
}
