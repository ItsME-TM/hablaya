"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { HEART_REGEN_MIN, MAX_HEARTS, currentHearts } from "@/lib/progress";
import { Sheet } from "@/components/Sheet";

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * The ❤️ chip on Home. Hearts refill on their own (one every 30 min), so the count and the countdown
 * update live here. Tapping it opens the hearts panel: how many, when the next one comes, how they work.
 */
export function HeartsSheet({ hearts: saved, heartsAt, due }: { hearts: number; heartsAt: string; due: number }) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { hearts, nextAt } = currentHearts(saved, heartsAt, now);
  const full = hearts >= MAX_HEARTS;

  // Tick every second while the panel is open, otherwise every 30 s (enough for the chip).
  useEffect(() => {
    if (full) return;
    const id = setInterval(() => setNow(Date.now()), open ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [open, full]);

  const fullAt = nextAt ? nextAt + (MAX_HEARTS - hearts - 1) * HEART_REGEN_MIN * 60_000 : null;

  return (
    <>
      <button
        onClick={() => {
          setNow(Date.now());
          setOpen(true);
        }}
        aria-label={`${hearts} hearts. Open hearts`}
        className="rounded-full bg-terra/10 px-3 py-1.5 text-sm font-bold text-terra"
      >
        ❤️ {hearts}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Hearts">
        <ul className="mt-3 flex justify-center gap-2" aria-label={`${hearts} of ${MAX_HEARTS} hearts`}>
          {Array.from({ length: MAX_HEARTS }, (_, i) => (
            <li key={i} className={`text-4xl ${i < hearts ? "anim-pop" : "opacity-30 grayscale"}`} style={{ animationDelay: `${i * 60}ms` }}>
              ❤️
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-2xl bg-line/60 p-4 text-center">
          {full ? (
            <>
              <p className="text-lg font-bold">Full hearts!</p>
              <p className="text-sm text-muted">You&apos;re ready for any lesson.</p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">Next heart in</p>
              <p className="text-3xl font-bold tabular-nums">{nextAt ? clock(nextAt - now) : "…"}</p>
              {fullAt && hearts < MAX_HEARTS - 1 && (
                <p className="mt-1 text-sm text-muted">
                  Full at {new Date(fullAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </p>
              )}
            </>
          )}
        </div>

        <ul className="mt-4 grid gap-2 text-sm">
          <li className="flex gap-3">
            <span>💔</span>
            <span>A mistake in a lesson costs one heart. With none left, lessons wait until one comes back.</span>
          </li>
          <li className="flex gap-3">
            <span>⏳</span>
            <span>Hearts come back on their own: one every {HEART_REGEN_MIN} minutes, up to {MAX_HEARTS}.</span>
          </li>
          <li className="flex gap-3">
            <span>🔁</span>
            <span>Finishing a Review gives one back straight away.</span>
          </li>
          <li className="flex gap-3">
            <span>🎮</span>
            <span>Review, Talk, Stories and Games never cost hearts.</span>
          </li>
        </ul>

        {!full && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            {due > 0 ? (
              <Link href="/review" className="btn-3d rounded-full bg-terra px-4 py-2.5 text-center font-semibold text-white">
                🔁 Review for a heart
              </Link>
            ) : (
              <Link href="/talk" className="btn-3d rounded-full bg-terra px-4 py-2.5 text-center font-semibold text-white">
                💬 Talk meanwhile
              </Link>
            )}
            <Link href="/games" className="btn-3d rounded-full border border-line bg-card px-4 py-2.5 text-center font-semibold">
              🎮 Play a game
            </Link>
          </div>
        )}
      </Sheet>
    </>
  );
}
