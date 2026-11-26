"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { lessonMode } from "@/lib/exercises";
import { sfx } from "@/lib/sfx";
import { LEGENDARY_CROWNS } from "@/lib/rewards";

export type PathNodeState = "done" | "current" | "locked";

const MAX_CROWNS = LEGENDARY_CROWNS;
const MODE_TEXT = {
  learn: { label: "New lesson", action: "Start" },
  practice: { label: "Practice", action: "Practise" },
  challenge: { label: "Challenge", action: "Take the challenge" },
} as const;

/**
 * One lesson circle on the Learn path. Tapping it opens a small preview card (like Duolingo) instead of
 * jumping straight in; the current lesson scrolls into view when the page opens.
 * Mastered lessons (5 crowns) offer the legendary run; passing it turns the node lavender with a 🏆.
 */
export function PathNodeLink({
  slug,
  title,
  emoji,
  phrases,
  crowns,
  legendary = false,
  state,
  color,
}: {
  slug: string;
  title: string;
  emoji: string;
  phrases: number;
  crowns: number;
  legendary?: boolean;
  state: PathNodeState;
  color: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Open the page where the learner is: the current lesson in the middle of the screen.
  useEffect(() => {
    if (state !== "current" || !rootRef.current) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rootRef.current.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  }, [state]);

  // Close the preview on a tap elsewhere or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    sfx.tap();
    setOpen((o) => !o);
  }

  const mastered = crowns >= MAX_CROWNS;
  const mode = MODE_TEXT[lessonMode(crowns)];
  const background =
    state === "locked" ? "var(--color-line)" : legendary ? "var(--color-lavender)" : state === "done" ? "var(--color-olive)" : color;

  return (
    <div ref={rootRef} className="relative flex flex-col items-center">
      {state === "current" && !open && (
        <span className="anim-bob mb-2 rounded-xl border border-line bg-card px-3 py-1 text-xs font-bold uppercase tracking-wide text-terra">
          Start
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-label={title}
        aria-expanded={open}
        className={`btn-3d relative flex h-[72px] w-[72px] items-center justify-center rounded-full text-3xl ${state === "current" ? "listening" : ""} ${state === "locked" ? "opacity-70" : ""}`}
        style={{ background, filter: state === "locked" ? "grayscale(1)" : undefined }}
      >
        {state === "locked" ? "🔒" : emoji}
        {crowns > 0 && (
          <span className="absolute -right-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full bg-saffron px-1 text-xs font-bold text-ink">
            {legendary ? "🏆" : `👑${crowns}`}
          </span>
        )}
      </button>
      <span className={`mt-2 text-sm font-semibold ${state === "locked" ? "text-muted" : ""}`}>{title}</span>

      {open && (
        <div
          className="anim-pop-over absolute top-full z-20 mt-2 w-60 rounded-2xl p-4 text-white shadow-lg"
          style={{ background: state === "locked" ? "var(--color-muted)" : background }}
        >
          <p className="font-bold">{title}</p>
          {state === "locked" ? (
            <p className="mt-1 text-sm text-white/90">Finish the lessons before this one to unlock it.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-white/90">
                {legendary ? "Legendary 🏆" : mastered ? "Mastered 👑" : mode.label} · {phrases} phrases
              </p>
              <div className="mt-2 flex gap-1" aria-label={`${crowns} of ${MAX_CROWNS} crowns`}>
                {Array.from({ length: MAX_CROWNS }, (_, i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i < crowns ? "bg-saffron" : "bg-white/30"}`} />
                ))}
              </div>
              {/* The current lesson is the likely next tap, so fetch it fully in advance. */}
              <Link
                href={`/learn/${slug}`}
                prefetch={state === "current" ? true : undefined}
                className="btn-3d mt-3 block rounded-xl bg-white py-2 text-center font-bold"
                style={{ color: background }}
              >
                {mastered ? "Practise again" : mode.action}
              </Link>
              {mastered && (
                <Link
                  href={`/learn/${slug}?legendary=1`}
                  className="btn-3d mt-2 block rounded-xl bg-lavender py-2 text-center font-bold text-white ring-2 ring-white/60"
                >
                  {legendary ? "🏆 Legendary again" : "🏆 Go legendary"}
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
