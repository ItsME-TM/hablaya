"use client";
import { useMemo, useState } from "react";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { DrillItem } from "@/lib/exercises";

/** Tap a Spanish phrase and its English meaning to match them. Mistakes don't cost hearts. */
export function MatchExercise({ pairs, disabled, onDone }: { pairs: DrillItem[]; disabled: boolean; onDone: (mistakes: number) => void }) {
  // Shuffle the right column once so it doesn't line up with the left.
  const right = useMemo(() => [...pairs].sort(() => Math.random() - 0.5), [pairs]);
  const [selEs, setSelEs] = useState<string | null>(null);
  const [selEn, setSelEn] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);

  function tryMatch(es: string | null, en: string | null) {
    if (!es || !en) return;
    const pair = pairs.find((p) => p.es === es);
    if (pair && pair.en === en) {
      sfx.correct();
      const next = new Set(matched).add(es);
      setMatched(next);
      if (next.size === pairs.length) onDone(mistakes);
    } else {
      sfx.wrong();
      setMistakes((m) => m + 1);
      setWrong(`${es}|${en}`);
      setTimeout(() => setWrong(null), 450);
    }
    setSelEs(null);
    setSelEn(null);
  }

  const cell = (active: boolean, done: boolean, bad: boolean) =>
    `btn-3d w-full rounded-2xl border-2 bg-card p-3 text-left font-medium transition-opacity ${
      done ? "border-olive text-olive opacity-40" : bad ? "anim-shake border-terra" : active ? "border-terra" : "border-line"
    }`;

  return (
    <div>
      <p className="text-sm font-semibold text-muted">Tap the matching pairs</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="grid gap-3">
          {pairs.map((p) => (
            <button
              key={p.es}
              disabled={disabled || matched.has(p.es)}
              onClick={() => {
                speak(p.es);
                setSelEs(p.es);
                tryMatch(p.es, selEn);
              }}
              className={cell(selEs === p.es, matched.has(p.es), !!wrong?.startsWith(`${p.es}|`))}
            >
              {p.es}
            </button>
          ))}
        </div>
        <div className="grid gap-3">
          {right.map((p) => {
            const done = matched.has(p.es);
            return (
              <button
                key={p.en}
                disabled={disabled || done}
                onClick={() => {
                  sfx.tap();
                  setSelEn(p.en);
                  tryMatch(selEs, p.en);
                }}
                className={cell(selEn === p.en, done, !!wrong?.endsWith(`|${p.en}`))}
              >
                {p.en}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
