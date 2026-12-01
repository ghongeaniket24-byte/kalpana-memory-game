# Memory Game — Live (solo + multiplayer)

A live multiplayer memory game you can host for a crowd. Play solo against the clock, or create a room — every player gets the same board, a live leaderboard, and a top-3 podium when the round ends. Retro 8-bit sounds, no audio files. Built with Next.js + Upstash Redis.

**Solo mode** (`/solo`): just you, the board, and the clock — every new game draws a different 8 photos from the whole pool, and your best scores stay on your device (localStorage).

**Multiplayer mode:** anyone can host their own game. Each game is an independent room with its own 6-letter code, host, players, rounds, and leaderboard. A round has a 16-card board (8 photo pairs), live leaderboard, top-3 podium, and ends on its own after 4 minutes. The photo pool holds **123 pictures**; each round draws a different 8 from the pool, seeded by the round, so repeat players can't memorize the pictures.

## Features

- **Two modes** — solo (no time limit, scores on-device) and multiplayer (per-room codes, 4-minute rounds).
- **Rooms** — every game is independent: its own 6-letter code, share link, and QR code. No players carry over between games.
- **Live leaderboard + podium** — fewest moves wins; fastest time breaks ties. Top-3 podium at the end of a round.
- **Host lobby** — live join stats, player list with join times, share box with QR code, and round controls.
- **Retro sounds** — 8-bit bleeps and fanfares synthesized in the browser with the Web Audio API. No audio files, no dependencies. Sound on/off toggle, persisted.
- **Usage stats** — plays, finishes, and rooms counted in Redis and shown on the home page (`GET /api/stats`).
- **Swap in your own photos** — replace the placeholder pool with your own images in one array (`src/lib/game.ts`).

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
```

Local dev uses the in-memory store (single process), so one browser tab can host and others can join from the same machine.

## Deploy

Deploy to Vercel (or any Next.js host). On Vercel:

```bash
npm install
npx vercel --prod
```

Then set `KV_REST_API_URL` and `KV_REST_API_TOKEN` in the project settings (Production) and redeploy. Also update `GAME_URL` in `src/app/page.tsx` to your own deployment URL so share links and QR codes point at your deployment.

## How it works

- **Create a game:** open the public link, enter your name, tap **Create a new game**.
  You become that game's host and get a 6-letter code plus a share link and QR code.
  Every new game starts with an empty player list — no players from any other game
  carry over.
- **Join a game:** open a host's link (it carries `?room=CODE`) or enter the 6-letter
  code on the home screen, enter your name, and wait in the lobby.
- The host taps **"I'm the host"** on the join screen, then joins — he lands in a
  **host lobby** instead of the waiting room: live stats (total joined, just joined
  in the last 60s, joined in the last 5 min) plus a live player list, newest first,
  with join times and a NEW badge for the last minute's joiners. The host lobby also
  has a share box: a QR code (generated per room, encodes that room's join link) plus
  the game link and a Copy link button — guests can keep joining any time before he
  taps **Start the round**. He taps **Start the round** from there.
- The host also sees a live line in the host controls during a round: how many
  joined, how many finished, and the best score so far. Everyone in the room gets
  the same board (seeded shuffle) at the same moment and the round clock starts for
  all.
- Fewest moves wins; fastest finish time (from round start) breaks ties.
- Scores are submitted automatically when a player finds all 8 pairs. The
  leaderboard polls every few seconds.
- The host taps **End the round** to show the top-3 podium, then **New round**
  to go back to the lobby and start again with a reshuffled board. A round
  also ends on its own after 4 minutes — the server flips it to ended on the
  next room poll, so a round can never run forever if the host forgets to tap End.

## Solo mode

- Open the public link and tap **Play solo** (or go to `/solo` directly).
- No room, no host, no time limit — the clock starts on your first flip.
- Every new game (and Play Again) draws a different 8 photos from the full
  123-photo pool, so repeat plays almost never repeat.
- Finishing records your moves + time on the device; the best score is tagged BEST.
  Clear scores needs a second tap to confirm.

## Photos

This public version uses **random placeholder photos from Lorem Picsum**
(https://picsum.photos). The pool in `src/lib/game.ts` (`PHOTOS`) lists 123 seeded
URLs (`https://picsum.photos/seed/memory-001/600/600`, …); seeded URLs are stable,
so each entry always loads the same image.

To use your own photos instead: replace the entries in `PHOTOS` with
`{ id, src: "/photos/your-photo.jpg", caption }` and drop the image files into
`public/photos/`. No other code changes needed — the board, the draw, and the
captions all come from that one array. (The `public/photos/` folder is git-ignored
so private photos never get committed by accident.)

## Shared state (important)

Serverless functions do not share in-memory state, so rooms, players and scores
live in **Upstash Redis** via its REST API. Keys are namespaced per room —
`kmg:room:<CODE>` (room state) and `kmg:players:<CODE>` (that room's players) —
so rooms are fully independent; scores live per round (`kmg:results:<roundId>`).
Set these env vars in your hosting project (Production):

- `KV_REST_API_URL` — e.g. `https://<id>.upstash.io`
- `KV_REST_API_TOKEN` — the Upstash REST token

Create the Redis database directly in the Upstash console (console.upstash.com,
free tier). Without these vars the app falls back to an in-memory store, which
works only for local single-process testing and is NOT shared between players
in production.

Free-tier note: Upstash free caps at 10k commands/day. Polling is adaptive
(5s at ≤20 players, up to 45s above 200) to stretch that budget.

## Retro sound effects

All sounds are synthesized in the browser with the Web Audio API
(`src/lib/sound.ts`) — no audio files, no dependencies. Pure 8-bit /
arcade character: square- and triangle-wave bleeps, coin-style chimes,
ascending arpeggios:

- **Tile flip** — short retro blip; **match** — two-note coin ding;
  **mismatch** — low descending buzz; **round start** — rising jingle;
  **win** — full ascending fanfare; **round end** — short descending
  jingle; **last 10 seconds** — countdown ticks; **buttons** — tiny click.
- A **Sound on/off** toggle sits under the title on both the home and
  solo pages, persisted in localStorage, default on. Audio only starts
  after your first tap (browser autoplay policy), so the game is silent
  until you interact.

## Usage stats

The game counts usage in the same Redis store (`kmg:stats:plays`,
`kmg:stats:finishes`, `kmg:stats:rooms`):

- **plays** — a new player joining a multiplayer room, or a solo game starting.
- **finishes** — a player finishing a multiplayer round, or a solo game finishing.
- **rooms** — rooms created.

`GET /api/stats` returns `{ plays, finishes, rooms }`, and the home page
shows the totals under the title. Counters start at 0 when first deployed;
plays before that aren't counted retroactively. Each count costs one extra
Redis command on the event that triggers it.

## Load notes

- Room state polls adaptively by player count; leaderboard polling rides along.
  Polling pauses when the tab is hidden.
- Scores are stored per round (`kmg:results:<roundId>`); old rounds are never
  deleted, so a new round never collides with an old leaderboard.
- Leaving a game removes that player from the room's player list (server-side),
  so the host lobby never shows stale players.
