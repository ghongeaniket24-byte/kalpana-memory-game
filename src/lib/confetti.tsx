import { useMemo } from "react";

// Lightweight win confetti — plain divs + CSS animation, no dependencies.
// Renders once per mount and falls out of view; pointer-events none so it
// never blocks taps.
const COLORS = ["#e9a319", "#2e9e5b", "#c0392b", "#7a4a08", "#f2b63d", "#4a90d9", "#e94f9e"];

export default function Confetti({ pieces = 48 }: { pieces?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.2 + Math.random() * 1.6,
        size: 6 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.5,
      })),
    [pieces]
  );
  return (
    <div className="confetti" aria-hidden="true">
      {items.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            width: p.size,
            height: p.size * 1.4,
            borderRadius: p.round ? "50%" : 2,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
          }}
        />
      ))}
    </div>
  );
}
