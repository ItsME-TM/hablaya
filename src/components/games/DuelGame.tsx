"use client";
import { useEffect, useState } from "react";
import { duelRounds } from "@/lib/duel";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const NEXT_AFTER_RIGHT_MS = 350;
const NEXT_AFTER_WRONG_MS = 900;
const MISS_PENALTY_SECONDS = 3;

/** The duel round: Spanish shown, pick the English. Both players get the same questions in the same order. */
export function DuelGame({ seed, lessons, api }: { seed: number; lessons: number; api: GameApi }) {
  const [roundAt] = useState(() => duelRounds(seed, lessons));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const { item, options } = roundAt(index);

  function choose(option: string) {
    if (picked) return;
    setPicked(option);
    const right = option === item.en;
    if (right) {
      sfx.correct(api.combo);
      api.hit();
    } else {
      sfx.wrong();
      api.miss(MISS_PENALTY_SECONDS);
    }
    setTimeout(
      () => {
        setPicked(null);
        setIndex((i) => i + 1);
      },
      right ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS,
    );
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= options.length) choose(options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <section key={index} className="card anim-card-in flex min-h-40 flex-col items-center justify-center p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">What does this mean?</p>
        <p className="mt-2 text-3xl font-bold leading-tight md:text-4xl">{item.es}</p>
      </section>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {options.map((option, i) => {
          const look = !picked
            ? "border-line"
            : option === item.en
              ? "border-olive bg-olive/15"
              : option === picked
                ? "anim-shake border-terra bg-terra/10"
                : "border-line opacity-50";
          return (
            <li key={option}>
              <button
                onClick={() => choose(option)}
                className={`btn-3d flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left text-lg font-semibold ${look}`}
              >
                <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-sm text-muted md:flex">
                  {i + 1}
                </span>
                {option}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
