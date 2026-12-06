"use client";
import { useEffect, useState } from "react";
import { createDeck, gapRound, hasGap, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const NEXT_AFTER_RIGHT_MS = 700;
const NEXT_AFTER_WRONG_MS = 1400;
const MISS_PENALTY_SECONDS = 3;

/** Fill the Gap: a Spanish phrase with one word missing; pick the word that completes it. Keys 1–4 answer. */
export function GapGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  // Only phrases of 2+ words can lose a word and still make sense; fall back to everything if there are too few.
  const [phrases] = useState(() => {
    const fits = pool.filter(hasGap);
    return fits.length >= 4 ? fits : pool;
  });
  const [deck] = useState(() => createDeck(phrases, loadRecent(), (i) => rememberPlayed([i.es])));
  const [round, setRound] = useState(() => gapRound(pool, deck.next()));
  const [picked, setPicked] = useState<string | null>(null);

  function choose(option: string) {
    if (picked) return;
    setPicked(option);
    const ok = option === round.answer;
    api.answer(round.item, ok);
    speak(round.item.es);
    if (ok) {
      sfx.correct(api.combo);
      api.hit();
    } else {
      sfx.wrong();
      api.miss(MISS_PENALTY_SECONDS);
    }
    setTimeout(
      () => {
        setPicked(null);
        setRound(gapRound(pool, deck.next()));
      },
      ok ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS,
    );
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= round.options.length) choose(round.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const filled = picked ? round.answer : null;
  return (
    <div>
      <section key={round.item.es} className="card anim-card-in flex min-h-40 flex-col items-center justify-center p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">Fill the gap</p>
        <p className="mt-2 text-2xl font-bold leading-snug md:text-3xl">
          {round.before}
          <span
            className={`mx-0.5 inline-block min-w-16 rounded-lg border-b-4 px-2 ${
              !picked ? "border-saffron bg-saffron/15" : picked === round.answer ? "border-olive bg-olive/15 text-olive" : "border-terra bg-terra/10 text-terra"
            }`}
          >
            {filled ?? " "}
          </span>
          {round.after}
        </p>
        <p className="mt-3 text-muted">{round.item.en}</p>
      </section>
      <ul className="mt-5 grid grid-cols-2 gap-3">
        {round.options.map((option, i) => {
          const state = !picked
            ? ""
            : option === round.answer
              ? "border-olive bg-olive/15"
              : option === picked
                ? "anim-shake border-terra bg-terra/10"
                : "opacity-50";
          return (
            <li key={option}>
              <button
                onClick={() => choose(option)}
                className={`btn-3d flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-line bg-card p-4 text-lg font-semibold ${state}`}
              >
                <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line text-xs text-muted md:flex">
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
