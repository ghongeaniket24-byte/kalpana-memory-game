// Retro chiptune sound effects, synthesized with the Web Audio API.
// No audio files, no dependencies, no external assets.
//
// Character is strictly 8-bit / arcade / Game Boy: square-wave and
// triangle-wave bleeps, coin-style chimes, ascending arpeggios for wins.
// No lo-fi, no ambient, no background music — every sound is a short,
// one-shot effect triggered by a game event.
//
// Autoplay policy: the AudioContext is created ONLY after a real user
// gesture (sound.unlock() is called from tap handlers). Timer-driven
// sounds (round-start jingle, countdown ticks) stay silent until the
// player has interacted at least once.

const MUTE_KEY = "kmg-sound-muted";

// Note frequencies (equal temperament) used by the jingles.
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const B5 = 987.77;
const C6 = 1046.5;
const E6 = 1318.51;
const G6 = 1567.98;
const C7 = 2093.0;

let ctx: AudioContext | null = null;
let unlocked = false;
let muted = false;

if (typeof window !== "undefined") {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    /* storage unavailable — default to sound on */
  }
}

function ac(): AudioContext | null {
  if (typeof window === "undefined" || !unlocked) return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx.state === "running" ? ctx : null;
}

interface Note {
  f: number;
  /** seconds after the sequence starts */
  at: number;
  /** seconds the note lasts */
  dur: number;
  type?: OscillatorType;
  /** linear gain, 0..1 (kept modest) */
  vol?: number;
  /** if set, pitch slides from f down/up to this frequency */
  slideTo?: number;
}

// Schedule one note (or pitch slide) on a live AudioContext.
function playNote(c: AudioContext, n: Note) {
  const t0 = c.currentTime + 0.01 + n.at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = n.type ?? "square";
  o.frequency.setValueAtTime(n.f, t0);
  if (n.slideTo) o.frequency.exponentialRampToValueAtTime(n.slideTo, t0 + n.dur);
  const v = n.vol ?? 0.06;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + n.dur + 0.05);
}

// Play a sequence of notes; a no-op when muted or not yet unlocked.
function seq(notes: Note[]) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  for (const n of notes) playNote(c, n);
}

export const sound = {
  isMuted(): boolean {
    return muted;
  },
  setMuted(m: boolean) {
    muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? "1" : "0");
    } catch {
      /* ignore */
    }
  },
  /** Call from any tap handler — enables audio for the session. */
  unlock() {
    unlocked = true;
    ac();
  },

  /** Tiny blip for button taps. */
  click() {
    seq([{ f: 900, at: 0, dur: 0.03, type: "square", vol: 0.04 }]);
  },
  /** Short retro blip when a tile flips over. */
  flip() {
    seq([{ f: 740, at: 0, dur: 0.06, type: "square", vol: 0.05 }]);
  },
  /** Coin-style two-note ding when a pair matches. */
  match() {
    seq([
      { f: B5, at: 0, dur: 0.09, type: "square", vol: 0.07 },
      { f: E6, at: 0.09, dur: 0.28, type: "square", vol: 0.07 },
    ]);
  },
  /** Low descending buzz — the classic arcade "wrong" sound. */
  mismatch() {
    seq([{ f: 180, at: 0, dur: 0.22, type: "sawtooth", vol: 0.06, slideTo: 90 }]);
  },
  /** Short rising jingle when a round starts. */
  start() {
    seq([
      { f: C5, at: 0, dur: 0.09, type: "square", vol: 0.06 },
      { f: E5, at: 0.09, dur: 0.09, type: "square", vol: 0.06 },
      { f: G5, at: 0.18, dur: 0.09, type: "square", vol: 0.06 },
      { f: C6, at: 0.27, dur: 0.18, type: "square", vol: 0.07 },
    ]);
  },
  /** The win fanfare: an ascending square-wave arpeggio with a triangle
      chord to land on — the "something nice plays" moment. */
  win() {
    seq([
      { f: C5, at: 0, dur: 0.12, type: "square", vol: 0.07 },
      { f: E5, at: 0.12, dur: 0.12, type: "square", vol: 0.07 },
      { f: G5, at: 0.24, dur: 0.12, type: "square", vol: 0.07 },
      { f: C6, at: 0.36, dur: 0.12, type: "square", vol: 0.07 },
      { f: E6, at: 0.48, dur: 0.12, type: "square", vol: 0.07 },
      { f: G6, at: 0.6, dur: 0.12, type: "square", vol: 0.07 },
      { f: C7, at: 0.72, dur: 0.35, type: "square", vol: 0.08 },
      // Triangle harmony under the climb, then the landing chord.
      { f: C5, at: 0, dur: 0.72, type: "triangle", vol: 0.04 },
      { f: C6, at: 0.72, dur: 0.5, type: "triangle", vol: 0.05 },
      { f: E6, at: 0.72, dur: 0.5, type: "triangle", vol: 0.05 },
      { f: G6, at: 0.72, dur: 0.5, type: "triangle", vol: 0.05 },
    ]);
  },
  /** Short descending jingle when a round ends. */
  roundEnd() {
    seq([
      { f: G5, at: 0, dur: 0.12, type: "triangle", vol: 0.06 },
      { f: E5, at: 0.12, dur: 0.12, type: "triangle", vol: 0.06 },
      { f: C5, at: 0.24, dur: 0.22, type: "triangle", vol: 0.06 },
    ]);
  },
  /** High tick for the last 10 seconds of a round. */
  tick() {
    seq([{ f: 1200, at: 0, dur: 0.03, type: "square", vol: 0.04 }]);
  },
};
