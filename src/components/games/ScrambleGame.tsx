"use client";
import { useEffect, useMemo, useState } from "react";
import { scrambleLetters, scrambleTarget, scrambleWords, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { normalize } from "@/lib/score";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 8;

/** Scramble: tap (or type) the shuffled letters in order to spell the Spanish. */
export function ScrambleGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [words] = useState(() => {
    const chosen = scrambleWords(pool, ROUNDS, loadRecent());
    rememberPlayed(chosen.map((w) => w.es));
    return chosen;
  });
  const [index, setIndex] = useState(0);
  const item = words[index];
  const target = useMemo(() => scrambleTarget(item.es), [item]);
  const letters = useMemo(() => target.replace(/ /g, ""), [target]);
  const [tiles, setTiles] = useState(() => scrambleLetters(scrambleTarget(words[0].es)));
  const [placed, setPlaced] = useState<number[]>([]); // indexes into tiles, in order
  const [state, setState] = useState<"play" | "right" | "wrong" | "shown">("play");
  const [helped, setHelped] = useState(false);

  function next() {
    const n = index + 1;
    if (n >= words.length) return api.finish();
    setIndex(n);
    setTiles(scrambleLetters(scrambleTarget(words[n].es)));
    setPlaced([]);
    setHelped(false);
    setState("play");
  }

  function check(order: number[]) {
    const built = order.map((i) => tiles[i]).join("");
    if (built === letters) {
      setState("right");
      sfx.correct();
      speak(item.es);
      api.hit(helped ? 10 : 30);
      api.answer(item, true, helped); // a wrong try before this is just a slip: the final result counts
      setTimeout(next, 900);
    } else {
      setState("wrong");
      sfx.wrong();
      api.miss();
      setTimeout(() => {
        setPlaced([]);
        setState("play");
      }, 700);
    }
  }

  function place(i: number) {
    if (state !== "play" || placed.includes(i)) return;
    sfx.tap();
    const order = [...placed, i];
    setPlaced(order);
    if (order.length === letters.length) check(order);
  }

  function unplace(pos: number) {
    if (state !== "play") return;
    setPlaced((p) => p.filter((_, k) => k !== pos));
  }

  /** Hint: keep the correct start, then place the next right letter. */
  function hint() {
    if (state !== "play") return;
    setHelped(true);
    let keep = 0;
    while (keep < placed.length && tiles[placed[keep]] === letters[keep]) keep++;
    const order = placed.slice(0, keep);
    const nextTile = tiles.findIndex((t, i) => t === letters[keep] && !order.includes(i));
    if (nextTile < 0) return;
    const now = [...order, nextTile];
    setPlaced(now);
    if (now.length === letters.length) check(now);
  }

  function skip() {
    if (state !== "play") return;
    setState("shown");
    api.miss();
    api.answer(item, false);
    speak(item.es);
    setTimeout(next, 1600);
  }

  // Desktop: type letters (accents optional), Backspace to undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Backspace") return unplace(placed.length - 1);
      if (e.key.length !== 1 || !/\p{L}/u.test(e.key)) return;
      const want = normalize(e.key);
      const exact = tiles.findIndex((t, i) => t === e.key.toLowerCase() && !placed.includes(i));
      const loose = tiles.findIndex((t, i) => normalize(t) === want && !placed.includes(i));
      const i = exact >= 0 ? exact : loose;
      if (i >= 0) place(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The answer slots, grouped by word.
  let cursor = 0;
  const slots = target.split(" ").map((w) =>
    w.split("").map(() => {
      const pos = cursor++;
      return { pos, tile: placed[pos] };
    }),
  );
  const shown = state === "shown";

  return (
    <div>
      <p className="text-sm text-muted">
        Word {index + 1} of {words.length}
      </p>
      <section key={index} className="card anim-card-in mt-2 p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">Spell in Spanish</p>
        <p className="mt-1 text-2xl font-bold">{item.en}</p>
        <div
          className={`mt-5 flex flex-wrap justify-center gap-x-5 gap-y-3 ${state === "wrong" ? "anim-shake" : ""}`}
          aria-label="Your answer"
        >
          {slots.map((word, wi) => (
            <div key={wi} className="flex gap-1">
              {word.map(({ pos, tile }) => {
                const ch = shown ? letters[pos] : tile !== undefined ? tiles[tile] : "";
                return (
                  <button
                    key={pos}
                    onClick={() => unplace(pos)}
                    className={`flex h-11 w-9 items-center justify-center rounded-lg border-b-4 text-xl font-bold md:h-12 md:w-10 ${
                      state === "right" ? "border-olive text-olive" : state === "wrong" ? "border-terra" : shown ? "border-saffron text-muted" : "border-line"
                    }`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <ul className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((t, i) => (
          <li key={i}>
            <button
              onClick={() => place(i)}
              disabled={placed.includes(i)}
              className="btn-3d h-12 w-12 rounded-xl border-2 border-line bg-card text-xl font-bold disabled:opacity-20 md:h-14 md:w-14"
            >
              {t}
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex justify-center gap-3">
        <button onClick={hint} className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 text-sm font-semibold">
          💡 Hint
        </button>
        <button onClick={skip} className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 text-sm font-semibold">
          Skip ›
        </button>
      </div>
    </div>
  );
}
