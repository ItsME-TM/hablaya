"use client";
import { useEffect, useState } from "react";
import { genderDeck, genderTip, type Article, type Noun } from "@/lib/gender";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameItem } from "@/lib/games";
import type { GameApi } from "./GameShell";

const NEXT_AFTER_RIGHT_MS = 450;
/** Long enough to read the tip. */
const NEXT_AFTER_WRONG_MS = 2200;
const MISS_PENALTY_SECONDS = 2;

/** Shuffled deck that reshuffles when it runs out and never repeats a word back to back. */
function makeDeck(nouns: Noun[]) {
  let order: Noun[] = [];
  let last: Noun | null = null;
  return () => {
    if (!order.length) order = [...nouns].sort(() => Math.random() - 0.5);
    let n = order.pop()!;
    if (n === last && order.length) [n, order[0]] = [order[0], n];
    last = n;
    return n;
  };
}

/** El or La?: a noun appears, the learner taps its article. A miss shows the rule (or the exception). */
export function GenderGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [next] = useState(() => makeDeck(genderDeck(pool)));
  const [noun, setNoun] = useState<Noun>(() => next());
  const [picked, setPicked] = useState<Article | null>(null);

  function choose(a: Article) {
    if (picked) return;
    setPicked(a);
    const ok = a === noun.article;
    speak(`${noun.article} ${noun.word}`);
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
        setNoun(next());
      },
      ok ? NEXT_AFTER_RIGHT_MS : NEXT_AFTER_WRONG_MS,
    );
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "1") choose("el");
      if (e.key === "ArrowRight" || e.key === "2") choose("la");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const wrong = picked && picked !== noun.article;
  return (
    <div>
      <section key={noun.word} className="card anim-card-in flex min-h-48 flex-col items-center justify-center p-6 text-center">
        <p className="text-4xl font-bold md:text-5xl">
          <span className={picked ? (wrong ? "text-terra" : "text-olive") : "text-muted"}>{picked ? noun.article : "__"}</span> {noun.word}
        </p>
        <p className="mt-2 text-muted">{noun.en}</p>
        {wrong && <p className="anim-pop mt-4 rounded-2xl bg-line/60 px-4 py-2 text-sm">💡 {genderTip(noun)}</p>}
      </section>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {(["el", "la"] as const).map((a) => {
          const state = !picked ? "" : a === noun.article ? "border-olive bg-olive/15" : a === picked ? "anim-shake border-terra bg-terra/10" : "opacity-50";
          return (
            <button
              key={a}
              onClick={() => choose(a)}
              className={`btn-3d rounded-2xl border-2 border-line bg-card py-6 text-3xl font-bold ${state}`}
            >
              {a}
            </button>
          );
        })}
      </div>
    </div>
  );
}
