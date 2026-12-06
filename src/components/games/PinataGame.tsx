"use client";
import { useEffect, useMemo, useState } from "react";
import {
  PINATA_KEYS,
  PINATA_MAX_MISSES,
  letterKey,
  pinataMask,
  pinataSolved,
  pinataWords,
  scrambleTarget,
  type GameItem,
} from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 5;
/** Points for a solved word, plus a bonus for each crack the piñata didn't take. */
const SOLVED_POINTS = 20;
const POINTS_PER_SPARE_CRACK = 5;
const NEXT_WORD_MS = 1600;

/** Piñata: guess the Spanish word letter by letter; 6 wrong letters and the piñata breaks. */
export function PinataGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [words] = useState(() => {
    const chosen = pinataWords(pool, ROUNDS, loadRecent());
    rememberPlayed(chosen.map((w) => w.es));
    return chosen;
  });
  const [index, setIndex] = useState(0);
  const [guessed, setGuessed] = useState<Set<string>>(() => new Set());
  const [misses, setMisses] = useState(0);
  const [hitKey, setHitKey] = useState(0); // restarts the "hit" wobble on each wrong letter
  const [state, setState] = useState<"play" | "solved" | "broken">("play");
  const item = words[index];
  const target = useMemo(() => scrambleTarget(item.es), [item]);
  const targetKeys = useMemo(() => new Set(target.replace(/ /g, "").split("").map(letterKey)), [target]);

  function nextWord() {
    const n = index + 1;
    if (n >= words.length) return api.finish();
    setIndex(n);
    setGuessed(new Set());
    setMisses(0);
    setState("play");
  }

  function guess(letter: string) {
    if (state !== "play" || guessed.has(letter)) return;
    const nowGuessed = new Set(guessed).add(letter);
    setGuessed(nowGuessed);

    if (!targetKeys.has(letter)) {
      const nowMisses = misses + 1;
      setMisses(nowMisses);
      setHitKey((k) => k + 1);
      sfx.wrong();
      if (nowMisses < PINATA_MAX_MISSES) return;
      setState("broken");
      api.miss();
      api.answer(item, false);
      speak(item.es);
      setTimeout(nextWord, NEXT_WORD_MS + 600);
      return;
    }

    sfx.tap();
    if (!pinataSolved(target, nowGuessed)) return;
    setState("solved");
    sfx.correct(api.combo);
    speak(item.es);
    api.hit(SOLVED_POINTS + (PINATA_MAX_MISSES - misses) * POINTS_PER_SPARE_CRACK);
    api.answer(item, true);
    setTimeout(nextWord, NEXT_WORD_MS);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1) return;
      const letter = letterKey(e.key);
      if (PINATA_KEYS.includes(letter)) guess(letter);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const mask = state === "broken" ? target.split("") : pinataMask(target, guessed);
  return (
    <div>
      <p className="text-center text-sm font-semibold text-muted">
        Word {index + 1} of {words.length}
      </p>

      <section key={item.es} className="card anim-card-in mt-2 flex flex-col items-center p-5 text-center">
        <div className="relative h-28">
          {state === "solved" ? (
            <p className="anim-burst text-6xl">🍬🎉🍭</p>
          ) : state === "broken" ? (
            <p className="anim-pop text-6xl">💥</p>
          ) : (
            <span className="anim-pinata inline-block text-7xl">
              <span key={hitKey} className={`inline-block ${hitKey ? "anim-pinata-hit" : ""}`}>
                🪅
              </span>
            </span>
          )}
        </div>
        <p className="text-xs uppercase tracking-wide text-muted">Spell the Spanish for</p>
        <p className="mt-1 text-2xl font-bold leading-tight">{item.en}</p>

        <p className="mt-4 flex flex-wrap justify-center gap-1.5" aria-label="The word so far">
          {mask.map((ch, i) =>
            ch === " " ? (
              <span key={i} className="w-3" />
            ) : (
              <span
                key={i}
                className={`flex h-10 w-8 items-end justify-center border-b-4 pb-0.5 text-2xl font-bold uppercase ${
                  state === "broken" && !guessed.has(letterKey(ch)) ? "border-terra text-terra" : "border-line"
                }`}
              >
                {ch === "_" ? "" : ch}
              </span>
            ),
          )}
        </p>

        <p className="mt-4 flex gap-1" aria-label={`${PINATA_MAX_MISSES - misses} cracks left`}>
          {Array.from({ length: PINATA_MAX_MISSES }, (_, i) => (
            <span key={i} className={`h-2.5 w-6 rounded-full ${i < misses ? "bg-terra" : "bg-line"}`} />
          ))}
        </p>
        {state === "broken" && <p className="anim-pop mt-2 text-sm font-semibold text-terra">It broke! The word was &ldquo;{item.es}&rdquo;</p>}
      </section>

      <div className="mt-4 grid grid-cols-7 gap-1.5 sm:grid-cols-9">
        {PINATA_KEYS.map((letter) => {
          const used = guessed.has(letter);
          const good = used && targetKeys.has(letter);
          return (
            <button
              key={letter}
              onClick={() => guess(letter)}
              disabled={used || state !== "play"}
              className={`btn-3d rounded-xl border-2 py-2.5 text-lg font-bold uppercase ${
                !used ? "border-line bg-card" : good ? "border-olive bg-olive/20 text-olive" : "border-line bg-line/60 text-muted opacity-50"
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );
}
