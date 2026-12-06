"use client";
import { useEffect, useMemo, useState } from "react";
import { builderPhrases, builderTiles, scrambleTarget, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 8;
/** Points for a sentence built on the first try, and after a wrong try. */
const FIRST_TRY_POINTS = 30;
const RETRY_POINTS = 10;
const NEXT_PHRASE_MS = 1000;
const RESET_AFTER_WRONG_MS = 800;

/** Sentence Builder: tap the shuffled Spanish words in order. One extra word doesn't belong. */
export function BuilderGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [phrases] = useState(() => {
    const chosen = builderPhrases(pool, ROUNDS, loadRecent());
    rememberPlayed(chosen.map((p) => p.es));
    return chosen;
  });
  const [index, setIndex] = useState(0);
  const item = phrases[index];
  const target = useMemo(() => scrambleTarget(item.es), [item]);
  const wordCount = target.split(" ").length;
  const [tiles, setTiles] = useState(() => builderTiles(scrambleTarget(phrases[0].es), pool));
  const [placed, setPlaced] = useState<number[]>([]); // indexes into tiles, in order
  const [state, setState] = useState<"play" | "right" | "wrong">("play");
  const [triedWrong, setTriedWrong] = useState(false);

  function next() {
    const n = index + 1;
    if (n >= phrases.length) return api.finish();
    setIndex(n);
    setTiles(builderTiles(scrambleTarget(phrases[n].es), pool));
    setPlaced([]);
    setTriedWrong(false);
    setState("play");
  }

  function check(order: number[]) {
    const built = order.map((i) => tiles[i]).join(" ");
    if (built === target) {
      setState("right");
      sfx.correct(api.combo);
      speak(item.es);
      api.hit(triedWrong ? RETRY_POINTS : FIRST_TRY_POINTS);
      // A wrong try first counts as a miss for word memory: word order is the point of this game.
      api.answer(item, !triedWrong);
      setTimeout(next, NEXT_PHRASE_MS);
      return;
    }
    setState("wrong");
    setTriedWrong(true);
    sfx.wrong();
    api.miss();
    setTimeout(() => {
      setPlaced([]);
      setState("play");
    }, RESET_AFTER_WRONG_MS);
  }

  function place(tileIndex: number) {
    if (state !== "play" || placed.includes(tileIndex)) return;
    sfx.tap();
    const order = [...placed, tileIndex];
    setPlaced(order);
    if (order.length === wordCount) check(order);
  }

  function unplace(position: number) {
    if (state !== "play") return;
    setPlaced((order) => order.filter((_, i) => i !== position));
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Backspace" && placed.length) unplace(placed.length - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const lineColor = state === "right" ? "border-olive bg-olive/10" : state === "wrong" ? "anim-shake border-terra bg-terra/10" : "border-line";
  return (
    <div>
      <p className="text-center text-sm font-semibold text-muted">
        Phrase {index + 1} of {phrases.length}
      </p>
      <section key={item.es} className="card anim-card-in mt-2 p-5 text-center">
        <p className="text-xs uppercase tracking-wide text-muted">Build it in Spanish</p>
        <p className="mt-1 text-2xl font-bold leading-tight">{item.en}</p>
        <div className={`mt-4 flex min-h-16 flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 ${lineColor}`}>
          {placed.length === 0 && <span className="text-sm text-muted">Tap the words below in order</span>}
          {placed.map((tileIndex, position) => (
            <button
              key={`${tileIndex}-${position}`}
              onClick={() => unplace(position)}
              className="anim-pop rounded-xl border-2 border-terra bg-terra/10 px-3 py-1.5 text-lg font-semibold"
            >
              {tiles[tileIndex]}
            </button>
          ))}
        </div>
        {state === "right" && <p className="anim-pop mt-2 font-semibold text-olive">✓ {item.es}</p>}
      </section>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((word, tileIndex) => {
          const used = placed.includes(tileIndex);
          return (
            <button
              key={`${word}-${tileIndex}`}
              onClick={() => place(tileIndex)}
              disabled={used}
              className={`btn-3d rounded-xl border-2 border-line bg-card px-4 py-2.5 text-lg font-semibold ${used ? "opacity-25" : ""}`}
            >
              {word}
            </button>
          );
        })}
      </div>
    </div>
  );
}
