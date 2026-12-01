// Shared game definitions — the board layout is derived from the round seed,
// so every player in the same round gets the exact same 16-card board.
export interface Photo {
  id: string;
  src: string;
  caption: string;
}

export const PHOTOS: Photo[] = [
  // Public demo pool: random placeholder photos from Lorem Picsum
  // (https://picsum.photos). Seeded URLs are stable, so each photo
  // always loads the same image. To use your own photos, replace
  // these entries with { id, src: "/photos/your-photo.jpg", caption }
  // and drop the image files into public/photos/.
  { id: "pic-001", src: "https://picsum.photos/seed/memory-001/600/600", caption: "Photo 1" },
  { id: "pic-002", src: "https://picsum.photos/seed/memory-002/600/600", caption: "Photo 2" },
  { id: "pic-003", src: "https://picsum.photos/seed/memory-003/600/600", caption: "Photo 3" },
  { id: "pic-004", src: "https://picsum.photos/seed/memory-004/600/600", caption: "Photo 4" },
  { id: "pic-005", src: "https://picsum.photos/seed/memory-005/600/600", caption: "Photo 5" },
  { id: "pic-006", src: "https://picsum.photos/seed/memory-006/600/600", caption: "Photo 6" },
  { id: "pic-007", src: "https://picsum.photos/seed/memory-007/600/600", caption: "Photo 7" },
  { id: "pic-008", src: "https://picsum.photos/seed/memory-008/600/600", caption: "Photo 8" },
  { id: "pic-009", src: "https://picsum.photos/seed/memory-009/600/600", caption: "Photo 9" },
  { id: "pic-010", src: "https://picsum.photos/seed/memory-010/600/600", caption: "Photo 10" },
  { id: "pic-011", src: "https://picsum.photos/seed/memory-011/600/600", caption: "Photo 11" },
  { id: "pic-012", src: "https://picsum.photos/seed/memory-012/600/600", caption: "Photo 12" },
  { id: "pic-013", src: "https://picsum.photos/seed/memory-013/600/600", caption: "Photo 13" },
  { id: "pic-014", src: "https://picsum.photos/seed/memory-014/600/600", caption: "Photo 14" },
  { id: "pic-015", src: "https://picsum.photos/seed/memory-015/600/600", caption: "Photo 15" },
  { id: "pic-016", src: "https://picsum.photos/seed/memory-016/600/600", caption: "Photo 16" },
  { id: "pic-017", src: "https://picsum.photos/seed/memory-017/600/600", caption: "Photo 17" },
  { id: "pic-018", src: "https://picsum.photos/seed/memory-018/600/600", caption: "Photo 18" },
  { id: "pic-019", src: "https://picsum.photos/seed/memory-019/600/600", caption: "Photo 19" },
  { id: "pic-020", src: "https://picsum.photos/seed/memory-020/600/600", caption: "Photo 20" },
  { id: "pic-021", src: "https://picsum.photos/seed/memory-021/600/600", caption: "Photo 21" },
  { id: "pic-022", src: "https://picsum.photos/seed/memory-022/600/600", caption: "Photo 22" },
  { id: "pic-023", src: "https://picsum.photos/seed/memory-023/600/600", caption: "Photo 23" },
  { id: "pic-024", src: "https://picsum.photos/seed/memory-024/600/600", caption: "Photo 24" },
  { id: "pic-025", src: "https://picsum.photos/seed/memory-025/600/600", caption: "Photo 25" },
  { id: "pic-026", src: "https://picsum.photos/seed/memory-026/600/600", caption: "Photo 26" },
  { id: "pic-027", src: "https://picsum.photos/seed/memory-027/600/600", caption: "Photo 27" },
  { id: "pic-028", src: "https://picsum.photos/seed/memory-028/600/600", caption: "Photo 28" },
  { id: "pic-029", src: "https://picsum.photos/seed/memory-029/600/600", caption: "Photo 29" },
  { id: "pic-030", src: "https://picsum.photos/seed/memory-030/600/600", caption: "Photo 30" },
  { id: "pic-031", src: "https://picsum.photos/seed/memory-031/600/600", caption: "Photo 31" },
  { id: "pic-032", src: "https://picsum.photos/seed/memory-032/600/600", caption: "Photo 32" },
  { id: "pic-033", src: "https://picsum.photos/seed/memory-033/600/600", caption: "Photo 33" },
  { id: "pic-034", src: "https://picsum.photos/seed/memory-034/600/600", caption: "Photo 34" },
  { id: "pic-035", src: "https://picsum.photos/seed/memory-035/600/600", caption: "Photo 35" },
  { id: "pic-036", src: "https://picsum.photos/seed/memory-036/600/600", caption: "Photo 36" },
  { id: "pic-037", src: "https://picsum.photos/seed/memory-037/600/600", caption: "Photo 37" },
  { id: "pic-038", src: "https://picsum.photos/seed/memory-038/600/600", caption: "Photo 38" },
  { id: "pic-039", src: "https://picsum.photos/seed/memory-039/600/600", caption: "Photo 39" },
  { id: "pic-040", src: "https://picsum.photos/seed/memory-040/600/600", caption: "Photo 40" },
  { id: "pic-041", src: "https://picsum.photos/seed/memory-041/600/600", caption: "Photo 41" },
  { id: "pic-042", src: "https://picsum.photos/seed/memory-042/600/600", caption: "Photo 42" },
  { id: "pic-043", src: "https://picsum.photos/seed/memory-043/600/600", caption: "Photo 43" },
  { id: "pic-044", src: "https://picsum.photos/seed/memory-044/600/600", caption: "Photo 44" },
  { id: "pic-045", src: "https://picsum.photos/seed/memory-045/600/600", caption: "Photo 45" },
  { id: "pic-046", src: "https://picsum.photos/seed/memory-046/600/600", caption: "Photo 46" },
  { id: "pic-047", src: "https://picsum.photos/seed/memory-047/600/600", caption: "Photo 47" },
  { id: "pic-048", src: "https://picsum.photos/seed/memory-048/600/600", caption: "Photo 48" },
  { id: "pic-049", src: "https://picsum.photos/seed/memory-049/600/600", caption: "Photo 49" },
  { id: "pic-050", src: "https://picsum.photos/seed/memory-050/600/600", caption: "Photo 50" },
  { id: "pic-051", src: "https://picsum.photos/seed/memory-051/600/600", caption: "Photo 51" },
  { id: "pic-052", src: "https://picsum.photos/seed/memory-052/600/600", caption: "Photo 52" },
  { id: "pic-053", src: "https://picsum.photos/seed/memory-053/600/600", caption: "Photo 53" },
  { id: "pic-054", src: "https://picsum.photos/seed/memory-054/600/600", caption: "Photo 54" },
  { id: "pic-055", src: "https://picsum.photos/seed/memory-055/600/600", caption: "Photo 55" },
  { id: "pic-056", src: "https://picsum.photos/seed/memory-056/600/600", caption: "Photo 56" },
  { id: "pic-057", src: "https://picsum.photos/seed/memory-057/600/600", caption: "Photo 57" },
  { id: "pic-058", src: "https://picsum.photos/seed/memory-058/600/600", caption: "Photo 58" },
  { id: "pic-059", src: "https://picsum.photos/seed/memory-059/600/600", caption: "Photo 59" },
  { id: "pic-060", src: "https://picsum.photos/seed/memory-060/600/600", caption: "Photo 60" },
  { id: "pic-061", src: "https://picsum.photos/seed/memory-061/600/600", caption: "Photo 61" },
  { id: "pic-062", src: "https://picsum.photos/seed/memory-062/600/600", caption: "Photo 62" },
  { id: "pic-063", src: "https://picsum.photos/seed/memory-063/600/600", caption: "Photo 63" },
  { id: "pic-064", src: "https://picsum.photos/seed/memory-064/600/600", caption: "Photo 64" },
  { id: "pic-065", src: "https://picsum.photos/seed/memory-065/600/600", caption: "Photo 65" },
  { id: "pic-066", src: "https://picsum.photos/seed/memory-066/600/600", caption: "Photo 66" },
  { id: "pic-067", src: "https://picsum.photos/seed/memory-067/600/600", caption: "Photo 67" },
  { id: "pic-068", src: "https://picsum.photos/seed/memory-068/600/600", caption: "Photo 68" },
  { id: "pic-069", src: "https://picsum.photos/seed/memory-069/600/600", caption: "Photo 69" },
  { id: "pic-070", src: "https://picsum.photos/seed/memory-070/600/600", caption: "Photo 70" },
  { id: "pic-071", src: "https://picsum.photos/seed/memory-071/600/600", caption: "Photo 71" },
  { id: "pic-072", src: "https://picsum.photos/seed/memory-072/600/600", caption: "Photo 72" },
  { id: "pic-073", src: "https://picsum.photos/seed/memory-073/600/600", caption: "Photo 73" },
  { id: "pic-074", src: "https://picsum.photos/seed/memory-074/600/600", caption: "Photo 74" },
  { id: "pic-075", src: "https://picsum.photos/seed/memory-075/600/600", caption: "Photo 75" },
  { id: "pic-076", src: "https://picsum.photos/seed/memory-076/600/600", caption: "Photo 76" },
  { id: "pic-077", src: "https://picsum.photos/seed/memory-077/600/600", caption: "Photo 77" },
  { id: "pic-078", src: "https://picsum.photos/seed/memory-078/600/600", caption: "Photo 78" },
  { id: "pic-079", src: "https://picsum.photos/seed/memory-079/600/600", caption: "Photo 79" },
  { id: "pic-080", src: "https://picsum.photos/seed/memory-080/600/600", caption: "Photo 80" },
  { id: "pic-081", src: "https://picsum.photos/seed/memory-081/600/600", caption: "Photo 81" },
  { id: "pic-082", src: "https://picsum.photos/seed/memory-082/600/600", caption: "Photo 82" },
  { id: "pic-083", src: "https://picsum.photos/seed/memory-083/600/600", caption: "Photo 83" },
  { id: "pic-084", src: "https://picsum.photos/seed/memory-084/600/600", caption: "Photo 84" },
  { id: "pic-085", src: "https://picsum.photos/seed/memory-085/600/600", caption: "Photo 85" },
  { id: "pic-086", src: "https://picsum.photos/seed/memory-086/600/600", caption: "Photo 86" },
  { id: "pic-087", src: "https://picsum.photos/seed/memory-087/600/600", caption: "Photo 87" },
  { id: "pic-088", src: "https://picsum.photos/seed/memory-088/600/600", caption: "Photo 88" },
  { id: "pic-089", src: "https://picsum.photos/seed/memory-089/600/600", caption: "Photo 89" },
  { id: "pic-090", src: "https://picsum.photos/seed/memory-090/600/600", caption: "Photo 90" },
  { id: "pic-091", src: "https://picsum.photos/seed/memory-091/600/600", caption: "Photo 91" },
  { id: "pic-092", src: "https://picsum.photos/seed/memory-092/600/600", caption: "Photo 92" },
  { id: "pic-093", src: "https://picsum.photos/seed/memory-093/600/600", caption: "Photo 93" },
  { id: "pic-094", src: "https://picsum.photos/seed/memory-094/600/600", caption: "Photo 94" },
  { id: "pic-095", src: "https://picsum.photos/seed/memory-095/600/600", caption: "Photo 95" },
  { id: "pic-096", src: "https://picsum.photos/seed/memory-096/600/600", caption: "Photo 96" },
  { id: "pic-097", src: "https://picsum.photos/seed/memory-097/600/600", caption: "Photo 97" },
  { id: "pic-098", src: "https://picsum.photos/seed/memory-098/600/600", caption: "Photo 98" },
  { id: "pic-099", src: "https://picsum.photos/seed/memory-099/600/600", caption: "Photo 99" },
  { id: "pic-100", src: "https://picsum.photos/seed/memory-100/600/600", caption: "Photo 100" },
  { id: "pic-101", src: "https://picsum.photos/seed/memory-101/600/600", caption: "Photo 101" },
  { id: "pic-102", src: "https://picsum.photos/seed/memory-102/600/600", caption: "Photo 102" },
  { id: "pic-103", src: "https://picsum.photos/seed/memory-103/600/600", caption: "Photo 103" },
  { id: "pic-104", src: "https://picsum.photos/seed/memory-104/600/600", caption: "Photo 104" },
  { id: "pic-105", src: "https://picsum.photos/seed/memory-105/600/600", caption: "Photo 105" },
  { id: "pic-106", src: "https://picsum.photos/seed/memory-106/600/600", caption: "Photo 106" },
  { id: "pic-107", src: "https://picsum.photos/seed/memory-107/600/600", caption: "Photo 107" },
  { id: "pic-108", src: "https://picsum.photos/seed/memory-108/600/600", caption: "Photo 108" },
  { id: "pic-109", src: "https://picsum.photos/seed/memory-109/600/600", caption: "Photo 109" },
  { id: "pic-110", src: "https://picsum.photos/seed/memory-110/600/600", caption: "Photo 110" },
  { id: "pic-111", src: "https://picsum.photos/seed/memory-111/600/600", caption: "Photo 111" },
  { id: "pic-112", src: "https://picsum.photos/seed/memory-112/600/600", caption: "Photo 112" },
  { id: "pic-113", src: "https://picsum.photos/seed/memory-113/600/600", caption: "Photo 113" },
  { id: "pic-114", src: "https://picsum.photos/seed/memory-114/600/600", caption: "Photo 114" },
  { id: "pic-115", src: "https://picsum.photos/seed/memory-115/600/600", caption: "Photo 115" },
  { id: "pic-116", src: "https://picsum.photos/seed/memory-116/600/600", caption: "Photo 116" },
  { id: "pic-117", src: "https://picsum.photos/seed/memory-117/600/600", caption: "Photo 117" },
  { id: "pic-118", src: "https://picsum.photos/seed/memory-118/600/600", caption: "Photo 118" },
  { id: "pic-119", src: "https://picsum.photos/seed/memory-119/600/600", caption: "Photo 119" },
  { id: "pic-120", src: "https://picsum.photos/seed/memory-120/600/600", caption: "Photo 120" },
  { id: "pic-121", src: "https://picsum.photos/seed/memory-121/600/600", caption: "Photo 121" },
  { id: "pic-122", src: "https://picsum.photos/seed/memory-122/600/600", caption: "Photo 122" },
  { id: "pic-123", src: "https://picsum.photos/seed/memory-123/600/600", caption: "Photo 123" },
];

/** How many pairs each round uses (16 cards). */
export const PAIRS_PER_ROUND = 8;

/** A round lasts at most 4 minutes — the server ends it automatically. */
export const ROUND_LIMIT_MS = 4 * 60 * 1000;

/** Room codes are 6 chars from an unambiguous alphabet (no 0/O, 1/I/l). */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

/** Normalizes a user-typed code: uppercase, no spaces. Null when invalid. */
export function normalizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

/** Deterministic PRNG (mulberry32) so the same seed => same shuffle everywhere. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 16 slots: 8 photo pairs, picked from the whole pool by the round seed.
 * The same seed always picks the same 8 (so every player in a round sees
 * the same board), but a new round — new seed — usually picks a different 8,
 * so repeat players can't memorize the pictures.
 */
export function buildBoard(seed: number): number[] {
  const rand = mulberry32(seed);
  const pool = [...Array(PHOTOS.length).keys()];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, PAIRS_PER_ROUND);
  const deck = [...chosen, ...chosen];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
