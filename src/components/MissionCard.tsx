"use client";
import { useEffect, useRef, useState } from "react";
import type { MissionGoal } from "@/data/missions";
import { Lola } from "@/components/Lola";

/** How long the "mission complete" moment stays before the card settles. */
const CELEBRATE_MS = 4000;

/**
 * The mission for a Talk scene: its goals, ticked off as Lola reports them. Tapping an open goal shows an
 * example line for when the learner is stuck. Collapses to one line so the chat keeps the room.
 */
export function MissionCard({
  goals,
  done,
  celebrate,
  onCelebrated,
}: {
  goals: MissionGoal[];
  done: number[];
  celebrate: boolean;
  onCelebrated: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [hint, setHint] = useState<number | null>(null);
  const complete = done.length >= goals.length;
  // The parent passes a fresh callback each render: keep the latest without restarting the timer.
  const celebrated = useRef(onCelebrated);
  useEffect(() => {
    celebrated.current = onCelebrated;
  });

  useEffect(() => {
    if (!celebrate) return;
    setOpen(true);
    const t = setTimeout(() => celebrated.current(), CELEBRATE_MS);
    return () => clearTimeout(t);
  }, [celebrate]);

  return (
    <section className={`card mt-3 overflow-hidden ${celebrate ? "anim-pop" : ""}`}>
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-4 py-2.5 text-left" aria-expanded={open}>
        <span aria-hidden>{complete ? "🏆" : "🎯"}</span>
        <span className="flex-1 text-sm font-semibold">{complete ? "Mission complete!" : "Your mission"}</span>
        <span className="flex gap-1" aria-label={`${done.length} of ${goals.length} goals done`}>
          {goals.map((_, i) => (
            <span key={i} className={`h-2 w-5 rounded-full ${done.includes(i + 1) ? "bg-olive" : "bg-line"}`} />
          ))}
        </span>
        <span className="text-xs text-muted">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t border-line px-4 py-3">
          {celebrate && (
            <div className="anim-pop mb-3 flex items-center gap-3 rounded-2xl bg-olive/15 p-3">
              <Lola mood="proud" size={44} />
              <p className="text-sm font-semibold">¡Misión cumplida! You did every goal in Spanish. Keep chatting or end the scene.</p>
            </div>
          )}
          <ul className="flex flex-col gap-1.5">
            {goals.map((g, i) => {
              const ok = done.includes(i + 1);
              return (
                <li key={g.en}>
                  <button
                    onClick={() => !ok && setHint(hint === i ? null : i)}
                    className={`flex w-full items-start gap-2 text-left text-sm ${ok ? "text-muted line-through" : ""}`}
                    disabled={ok}
                  >
                    <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${ok ? "border-olive bg-olive text-white" : "border-line"}`}>
                      {ok ? "✓" : ""}
                    </span>
                    <span className="flex-1">{g.en}</span>
                    {!ok && <span className="text-xs text-terra">{hint === i ? "hide" : "hint"}</span>}
                  </button>
                  {hint === i && !ok && (
                    <p className="anim-card-in ml-6 mt-1 rounded-xl bg-saffron/20 px-3 py-1 text-sm" lang="es">
                      Try: <span className="font-semibold">{g.hint}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
