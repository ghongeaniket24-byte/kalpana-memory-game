import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Memory Game — Live",
  description: "A live multiplayer memory game. Join with your name, play the same board as everyone, and race to the top of the leaderboard.",
  openGraph: {
    title: "Memory Game — Live",
    description:
      "A live multiplayer memory game — 16 cards, 8 pairs, 4-minute rounds. Create a game, share the code, and race your friends to the top of the leaderboard.",
    type: "website",
    images: [
      {
        url: "https://picsum.photos/seed/memory-001/1200/630",
        width: 1200,
        height: 630,
        alt: "Memory Game",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#e9a319",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
