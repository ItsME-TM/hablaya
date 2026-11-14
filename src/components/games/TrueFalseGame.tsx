"use client";
import { useEffect, useState } from "react";
import { createDeck, trueFalseRound, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

/** True or False: does this English belong to this Spanish? ← false, → true. */
export function TrueFalseGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [deck] = useState(() => createDeck(pool, loadRecent(), (i) => rememberPlayed([i.es])));
  const [round, setRound] = useState(() => trueFalseRound(pool, undefined, deck.next()));
  const [result, setResult] = useState<"right" | "wrong" | null>(null);

  function answer(saysTrue: boolean) {
    if (result) return;
    const ok = saysTrue === round.isTrue;
    api.answer(round.item, ok);
    setResult(ok ? "right" : "wrong");
    if (ok) {
      sfx.correct();
      api.hit();
    } else {
      sfx.wrong();
      api.miss(2);
    }
    setTimeout(
      () => {
        setResult(null);
        setRound(trueFalseRound(pool, round.item, deck.next()));
      },
      ok ? 300 : 1000,
    );
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") answer(true);
      if (e.key === "ArrowLeft") answer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <section
        key={round.item.es + round.shown}
        className={`card anim-card-in p-8 text-center transition-colors ${
          result === "right" ? "border-olive bg-olive/10" : result === "wrong" ? "anim-shake border-terra bg-terra/10" : ""
        }`}
      >
        <p className="text-3xl font-bold leading-tight md:text-4xl">{round.item.es}</p>
        <p className="my-3 text-2xl text-muted">=</p>
        <p className="text-xl font-semibold md:text-2xl">{round.shown}</p>
        {result === "wrong" && !round.isTrue && <p className="anim-pop mt-3 text-sm text-muted">It means: {round.item.en}</p>}
      </section>
      <div className="mt-6 grid grid-cols-2 gap-4">
        <button onClick={() => answer(false)} className="btn-3d rounded-2xl bg-terra py-5 text-2xl font-bold text-white">
          ✗ <span className="text-lg">False</span>
        </button>
        <button onClick={() => answer(true)} className="btn-3d rounded-2xl bg-olive py-5 text-2xl font-bold text-white">
          ✓ <span className="text-lg">True</span>
        </button>
      </div>
      <p className="mt-3 hidden text-center text-xs text-muted md:block">← false · → true</p>
    </div>
  );
}
