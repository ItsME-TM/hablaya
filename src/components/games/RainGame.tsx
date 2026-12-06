"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { createDeck, rainFallMs, rainRound, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { haptic } from "@/lib/haptics";
import type { GameApi } from "./GameShell";

const LIVES = 3;
/** Each column falls at a slightly different speed and start, so the words don't drop as one block. */
const COLUMN_SPEED = [1, 0.88, 1.12];
const COLUMN_DELAY_MS = [0, 350, 150];
/** Pause after a catch / a miss before the next wave starts. */
const NEXT_AFTER_CATCH_MS = 550;
const NEXT_AFTER_MISS_MS = 1300;

type Outcome = { kind: "caught" | "wrong" | "landed"; picked?: string };

/** Word Rain: the English is shown, Spanish phrases fall, tap the matching one before it lands. 3 lives. */
export function RainGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [deck] = useState(() => createDeck(pool, loadRecent(), (i) => rememberPlayed([i.es])));
  const [wave, setWave] = useState(0);
  const [round, setRound] = useState(() => rainRound(pool, undefined, deck.next()));
  const [lives, setLives] = useState(LIVES);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  function nextWave(livesLeft: number) {
    if (livesLeft <= 0) return api.finish();
    setOutcome(null);
    setWave((w) => w + 1);
    setRound(rainRound(pool, round.item, deck.next()));
  }

  function loseLife(result: Outcome) {
    if (outcome) return;
    setOutcome(result);
    sfx.wrong();
    api.miss();
    api.answer(round.item, false);
    speak(round.item.es);
    const left = lives - 1;
    setLives(left);
    if (left > 0) haptic("heart");
    setTimeout(() => nextWave(left), NEXT_AFTER_MISS_MS);
  }

  function catchWord(option: string) {
    if (outcome) return;
    if (option !== round.item.es) return loseLife({ kind: "wrong", picked: option });
    setOutcome({ kind: "caught", picked: option });
    sfx.correct(api.combo);
    // Later waves fall faster, so they're worth more.
    api.hit(10 + Math.min(wave, 10));
    api.answer(round.item, true);
    speak(round.item.es);
    setTimeout(() => nextWave(lives), NEXT_AFTER_CATCH_MS);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= round.options.length) catchWord(round.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const fallMs = rainFallMs(wave);
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-muted">Wave {wave + 1}</p>
        <p className="text-lg" aria-label={`${lives} lives left`}>
          {Array.from({ length: LIVES }, (_, i) => (
            <span key={i} className={i < lives ? "" : "opacity-25 grayscale"}>
              ❤️
            </span>
          ))}
        </p>
      </div>

      <section key={`target-${wave}`} className="card anim-card-in mt-2 p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-muted">Catch the Spanish for</p>
        <p className="mt-1 text-2xl font-bold leading-tight md:text-3xl">{round.item.en}</p>
      </section>

      <div
        key={`sky-${wave}`}
        className="relative mt-3 h-[22rem] overflow-hidden rounded-3xl border border-line bg-sky/10"
        style={{ "--rain-floor": "18rem" } as CSSProperties}
      >
        {round.options.map((option, column) => {
          const isAnswer = option === round.item.es;
          const state = !outcome
            ? "border-line bg-card"
            : isAnswer
              ? "border-olive bg-olive/20"
              : option === outcome.picked
                ? "border-terra bg-terra/15" // no shake class: its animation would replace the fall and jump to the top
                : "border-line bg-card opacity-40";
          return (
            <button
              key={option}
              onClick={() => catchWord(option)}
              onAnimationEnd={isAnswer ? () => loseLife({ kind: "landed" }) : undefined}
              className={`anim-rain absolute top-0 rounded-2xl border-2 px-2 py-3 text-center text-sm font-semibold leading-snug shadow-sm md:text-base ${state}`}
              style={{
                left: `calc(${(column * 100) / round.options.length}% + 0.25rem)`,
                width: `calc(${100 / round.options.length}% - 0.5rem)`,
                animationDuration: `${Math.round(fallMs * COLUMN_SPEED[column % COLUMN_SPEED.length])}ms`,
                animationDelay: `${COLUMN_DELAY_MS[column % COLUMN_DELAY_MS.length]}ms`,
                animationPlayState: outcome ? "paused" : "running",
              }}
            >
              <span className="mr-1 hidden text-xs text-muted md:inline">{column + 1}</span>
              {option}
            </button>
          );
        })}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-olive/20" aria-hidden />
        {outcome?.kind === "landed" && (
          <p className="anim-pop absolute inset-x-0 bottom-12 text-center font-bold text-terra">💦 Splash! It landed.</p>
        )}
      </div>
    </div>
  );
}
