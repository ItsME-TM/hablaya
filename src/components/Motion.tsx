"use client";
import { useEffect, useRef, useState } from "react";

/*
 * Small motion pieces shared across screens. Each one animates only transform, opacity or a stroke, so it stays
 * smooth on phones, and each has a still version under Reduce Motion (see the "Motion kit" block in globals.css).
 */

/**
 * Text that changes state ("Run now" → "Running…", a friend code → "Copied ✓"): the new text slides up into place
 * instead of jumping.
 */
export function SwapText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span key={text} className={`anim-swap-in inline-block ${className}`}>
      {text}
    </span>
  );
}

/** An icon or glyph that changes (🎤 → ■ → …): the new one turns and scales in. */
export function SwapIcon({ icon, className = "" }: { icon: string; className?: string }) {
  return (
    <span key={icon} aria-hidden className={`anim-icon-swap inline-block ${className}`}>
      {icon}
    </span>
  );
}

/** A tick or cross that draws itself, for "correct" / "wrong" results and checkboxes. */
export function DrawMark({ kind, className = "" }: { kind: "check" | "cross"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`draw-mark ${className}`} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
      {kind === "check" ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
      ) : (
        <>
          <path d="M7 7l10 10" pathLength={1} />
          <path d="M17 7L7 17" pathLength={1} className="draw-mark-late" />
        </>
      )}
    </svg>
  );
}

/**
 * A small toast above the tab bar that opens, stays for `ms`, then closes with its own animation.
 * Give it a new `id` each time something happens (a save, an error); the same id twice shows once.
 */
export function Toast({ id, text, tone = "ok", ms = 2200 }: { id: number; text: string; tone?: "ok" | "error"; ms?: number }) {
  const [shown, setShown] = useState<{ id: number; text: string; tone: string } | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!id || !text) return;
    setShown({ id, text, tone });
    setLeaving(false);
    const close = setTimeout(() => setLeaving(true), ms);
    const remove = setTimeout(() => setShown(null), ms + 220);
    return () => {
      clearTimeout(close);
      clearTimeout(remove);
    };
  }, [id, text, tone, ms]);

  if (!shown) return null;
  const colour = shown.tone === "error" ? "bg-terra text-white" : "bg-olive text-white";
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div key={shown.id} data-leaving={leaving || undefined} className={`toast flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg ${colour}`}>
        <DrawMark kind={shown.tone === "error" ? "cross" : "check"} className="h-4 w-4 shrink-0" />
        <span>{shown.text}</span>
      </div>
    </div>
  );
}

/**
 * The text that was in an input when it was sent, dissolving away over the input (blur + rise + fade) while the
 * input itself is already empty. Render it inside a `relative` box that wraps the input.
 */
export function useDissolve() {
  const [ghost, setGhost] = useState<{ id: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function dissolve(text: string) {
    if (!text) return;
    if (timer.current) clearTimeout(timer.current);
    setGhost({ id: Date.now(), text });
    timer.current = setTimeout(() => setGhost(null), 520);
  }

  const node = ghost ? (
    <span key={ghost.id} aria-hidden className="input-dissolve pointer-events-none absolute inset-y-0 left-4 right-4 flex items-center overflow-hidden whitespace-nowrap">
      {ghost.text}
    </span>
  ) : null;

  return { dissolve, node };
}
