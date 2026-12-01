// Shared state for the party rooms.
//
// Every game is its own room, identified by a short 6-letter code:
//   - `kmg:room:<CODE>`    — the room state (lobby / playing / ended)
//   - `kmg:players:<CODE>` — the players who joined that room
// Scores live per round (`kmg:results:<roundId>`); round ids are UUIDs,
// so they never collide across rooms.
//
// Production store: Vercel KV (Upstash Redis) via its REST API, configured with
//   KV_REST_API_URL and KV_REST_API_TOKEN (set in the Vercel project settings).
// Without those env vars the app falls back to an in-memory store, which is
// ONLY for local development — serverless functions do not share memory, so
// the memory store must never be used in production.
export type RoomStatus = "lobby" | "playing" | "ended";

export interface RoomState {
  code: string;
  status: RoomStatus;
  roundId: string | null;
  seed: number;
  startedAt: number;
  endedAt: number | null;
  hostToken: string | null;
}

export interface PlayerEntry {
  playerId: string;
  name: string;
  joinedAt: number;
}

export interface ScoreEntry {
  playerId: string;
  name: string;
  moves: number;
  timeMs: number;
  finishedAt: number;
}

export interface GameStats {
  plays: number;
  finishes: number;
  rooms: number;
}

export interface Store {
  getRoom(code: string): Promise<RoomState | null>;
  setRoom(code: string, room: RoomState): Promise<void>;
  getPlayers(code: string): Promise<PlayerEntry[]>;
  upsertPlayer(code: string, p: PlayerEntry): Promise<void>;
  removePlayer(code: string, playerId: string): Promise<void>;
  getPlayer(code: string, playerId: string): Promise<PlayerEntry | null>;
  getResults(roundId: string): Promise<ScoreEntry[]>;
  /** Number of players currently in a room (HLEN — 1 command). */
  getPlayerCount(code: string): Promise<number>;
  /** A round's results plus the current player count, in ONE pipeline round
      trip (2 commands). Used by the merged room-state poll. */
  getResultsAndCount(roundId: string, code: string): Promise<{ results: ScoreEntry[]; totalPlayers: number }>;
  /** Stores the score only if the player has no score yet for this round. Returns true if stored. */
  submitScore(roundId: string, s: ScoreEntry): Promise<boolean>;
  /** Usage counters (kmg:stats:*): total plays, finished games, rooms created. */
  incrStat(key: "plays" | "finishes" | "rooms"): Promise<void>;
  getStats(): Promise<GameStats>;
}

const roomKey = (code: string) => `kmg:room:${code}`;
const playersKey = (code: string) => `kmg:players:${code}`;
const resultsKey = (roundId: string) => `kmg:results:${roundId}`;

// ---------------- In-memory store (local dev only) ----------------
class MemoryStore implements Store {
  private rooms = new Map<string, RoomState>();
  private players = new Map<string, Map<string, PlayerEntry>>();
  private results = new Map<string, Map<string, ScoreEntry>>();
  private stats: GameStats = { plays: 0, finishes: 0, rooms: 0 };

  async getRoom(code: string) {
    return this.rooms.get(code) ?? null;
  }
  async setRoom(code: string, room: RoomState) {
    this.rooms.set(code, room);
  }
  async getPlayers(code: string) {
    const m = this.players.get(code);
    return m ? [...m.values()].sort((a, b) => a.joinedAt - b.joinedAt) : [];
  }
  async upsertPlayer(code: string, p: PlayerEntry) {
    let m = this.players.get(code);
    if (!m) {
      m = new Map();
      this.players.set(code, m);
    }
    m.set(p.playerId, p);
  }
  async removePlayer(code: string, playerId: string) {
    this.players.get(code)?.delete(playerId);
  }
  async getPlayer(code: string, playerId: string) {
    return this.players.get(code)?.get(playerId) ?? null;
  }
  async getResults(roundId: string) {
    const m = this.results.get(roundId);
    return m ? [...m.values()] : [];
  }
  async getPlayerCount(code: string) {
    return this.players.get(code)?.size ?? 0;
  }
  async getResultsAndCount(roundId: string, code: string) {
    return { results: await this.getResults(roundId), totalPlayers: await this.getPlayerCount(code) };
  }
  async submitScore(roundId: string, s: ScoreEntry) {
    let m = this.results.get(roundId);
    if (!m) {
      m = new Map();
      this.results.set(roundId, m);
    }
    if (m.has(s.playerId)) return false;
    m.set(s.playerId, s);
    return true;
  }
  async incrStat(key: "plays" | "finishes" | "rooms") {
    this.stats[key]++;
  }
  async getStats(): Promise<GameStats> {
    return { ...this.stats };
  }
}

// ---------------- Vercel KV (Upstash REST) store ----------------
class KvStore implements Store {
  private url: string;
  private token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/$/, "");
    this.token = token;
  }

  private async pipeline(commands: unknown[][]): Promise<unknown[]> {
    const res = await fetch(`${this.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`KV pipeline failed: ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(`KV error: ${data.error}`);
    return (data as { result: unknown }[]).map((d) => d.result);
  }

  async getRoom(code: string): Promise<RoomState | null> {
    const [raw] = await this.pipeline([["GET", roomKey(code)]]);
    if (!raw || typeof raw !== "string") return null;
    try {
      return JSON.parse(raw) as RoomState;
    } catch {
      return null;
    }
  }

  async setRoom(code: string, room: RoomState) {
    await this.pipeline([["SET", roomKey(code), JSON.stringify(room)]]);
  }

  async getPlayers(code: string): Promise<PlayerEntry[]> {
    const [raw] = await this.pipeline([["HGETALL", playersKey(code)]]);
    return parseHash<PlayerEntry>(raw);
  }

  async upsertPlayer(code: string, p: PlayerEntry) {
    await this.pipeline([["HSET", playersKey(code), p.playerId, JSON.stringify(p)]]);
  }

  async removePlayer(code: string, playerId: string) {
    await this.pipeline([["HDEL", playersKey(code), playerId]]);
  }

  async getPlayer(code: string, playerId: string) {
    const [raw] = await this.pipeline([["HGET", playersKey(code), playerId]]);
    if (!raw || typeof raw !== "string") return null;
    try {
      return JSON.parse(raw) as PlayerEntry;
    } catch {
      return null;
    }
  }

  async getResults(roundId: string): Promise<ScoreEntry[]> {
    const [raw] = await this.pipeline([["HGETALL", resultsKey(roundId)]]);
    return parseHash<ScoreEntry>(raw);
  }

  async getPlayerCount(code: string): Promise<number> {
    const [n] = await this.pipeline([["HLEN", playersKey(code)]]);
    return typeof n === "number" ? n : 0;
  }

  async getResultsAndCount(roundId: string, code: string): Promise<{ results: ScoreEntry[]; totalPlayers: number }> {
    const [raw, n] = await this.pipeline([
      ["HGETALL", resultsKey(roundId)],
      ["HLEN", playersKey(code)],
    ]);
    return { results: parseHash<ScoreEntry>(raw), totalPlayers: typeof n === "number" ? n : 0 };
  }

  async submitScore(roundId: string, s: ScoreEntry): Promise<boolean> {
    // HSETNX semantics via pipeline: check-then-set is not atomic, but the
    // worst case is a duplicate submission overwriting an identical first
    // finish; we guard by only writing when the field is absent.
    const [existing] = await this.pipeline([["HGET", resultsKey(roundId), s.playerId]]);
    if (existing) return false;
    await this.pipeline([["HSET", resultsKey(roundId), s.playerId, JSON.stringify(s)]]);
    return true;
  }
  async incrStat(key: "plays" | "finishes" | "rooms") {
    await this.pipeline([["INCR", `kmg:stats:${key}`]]);
  }
  async getStats(): Promise<GameStats> {
    const [plays, finishes, rooms] = await this.pipeline([
      ["GET", "kmg:stats:plays"],
      ["GET", "kmg:stats:finishes"],
      ["GET", "kmg:stats:rooms"],
    ]);
    const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
    return { plays: n(plays), finishes: n(finishes), rooms: n(rooms) };
  }
}

function parseHash<T>(raw: unknown): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    const out: T[] = [];
    for (let i = 1; i < raw.length; i += 2) {
      try {
        out.push(JSON.parse(String(raw[i])) as T);
      } catch {
        /* skip bad entries */
      }
    }
    return out;
  }
  if (typeof raw === "object") {
    return Object.values(raw as Record<string, string>).map((v) => {
      try {
        return JSON.parse(v) as T;
      } catch {
        return null;
      }
    }).filter((v): v is T => v !== null);
  }
  return [];
}

// The singleton lives on globalThis, not module scope: in `next dev` each
// API route is compiled as its own module graph, so a module-level variable
// would give every route a different in-memory store and the room would
// never be visible across routes. globalThis is shared by the whole
// process, so all routes see the same store.
declare global {
  var __kmgStore: Store | undefined;
}

export function getStore(): Store {
  if (globalThis.__kmgStore) return globalThis.__kmgStore;
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (url && token) {
    globalThis.__kmgStore = new KvStore(url, token);
  } else {
    console.warn(
      "[kmg] KV env vars missing — using in-memory store (local dev only, NOT shared across serverless instances)"
    );
    globalThis.__kmgStore = new MemoryStore();
  }
  return globalThis.__kmgStore;
}
