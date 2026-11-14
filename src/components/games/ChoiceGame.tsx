"use client";
import { useEffect, useState } from "react";
import { choiceRound, createDeck, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

/**
 * Word Rush ("read": Spanish shown, pick the English) and Listen & Pick ("listen": Spanish spoken,
 * pick the Spanish you heard). Keys 1–4 answer, Space replays the audio.
 */
export function ChoiceGame({ pool, api, mode }: { pool: GameItem[]; api: GameApi; mode: "read" | "listen" }) {
  const answer = mode === "read" ? "en" : "es";
  // Weighted, no repeats until every phrase has come up; recently played phrases come last.
  const [deck] = useState(() => createDeck(pool, loadRecent(), (i) => rememberPlayed([i.es])));
  const [round, setRound] = useState(() => choiceRound(pool, answer, undefined, deck.next()));
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "listen") speak(round.item.es);
  }, [round, mode]);

  function choose(option: string) {
    if (picked) return;
    setPicked(option);
    const ok = option === round.item[answer];
    api.answer(round.item, ok);
    if (ok) {
      sfx.correct();
      api.hit();
    } else {
      sfx.wrong();
      api.miss(3);
    }
    setTimeout(
      () => {
        setPicked(null);
        setRound(choiceRound(pool, answer, round.item, deck.next()));
      },
      ok ? 350 : 900,
    );
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= round.options.length) choose(round.options[n - 1]);
      if (e.key === " " && mode === "listen") {
        e.preventDefault();
        speak(round.item.es);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <section key={round.item.es} className="card anim-card-in flex min-h-40 flex-col items-center justify-center p-6 text-center">
        {mode === "read" ? (
          <>
            <p className="text-sm uppercase tracking-wide text-muted">What does this mean?</p>
            <p className="mt-2 text-3xl font-bold leading-tight md:text-4xl">{round.item.es}</p>
          </>
        ) : (
          <>
            <button
              onClick={() => speak(round.item.es)}
              className="btn-3d flex h-20 w-20 items-center justify-center rounded-full bg-olive text-4xl text-white"
              aria-label="Play again"
            >
              🔊
            </button>
            <p className="mt-3 text-sm text-muted">Tap to hear it again</p>
            {picked && <p className="anim-pop mt-2 text-sm text-muted">{round.item.en}</p>}
          </>
        )}
      </section>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {round.options.map((o, i) => {
          const isAnswer = o === round.item[answer];
          const state = !picked ? "" : isAnswer ? "border-olive bg-olive/15" : o === picked ? "anim-shake border-terra bg-terra/10" : "opacity-50";
          return (
            <li key={o}>
              <button
                onClick={() => choose(o)}
                className={`btn-3d flex w-full items-center gap-3 rounded-2xl border-2 border-line bg-card p-4 text-left text-lg font-semibold ${state}`}
              >
                <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-sm text-muted md:flex">
                  {i + 1}
                </span>
                {o}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
