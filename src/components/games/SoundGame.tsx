"use client";
import { useEffect, useRef, useState } from "react";
import { SOUND_KINDS, soundRound, type SoundRound, type SoundSet } from "@/lib/soundPairs";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 12;
const FULL_POINTS = 15;
const RECENT_SETS = 5;
const SLOW_RATE = 0.6;
const NEXT_AFTER_RIGHT_MS = 1000;

/**
 * Sound Pairs: Lola says one word of a minimal pair (pero / perro, papa / papá); the learner picks the
 * one they heard. After a miss, both are said one after the other so the difference sinks in.
 */
export function SoundGame({ api }: { api: GameApi }) {
  const recent = useRef<SoundSet[]>([]);
  const [round, setRound] = useState<SoundRound>(() => soundRound());
  const [index, setIndex] = useState(0);
  const [plays, setPlays] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  function play() {
    speak(round.answer.es, plays % 2 === 1 ? SLOW_RATE : undefined);
    setPlays((n) => n + 1);
  }

  useEffect(() => {
    speak(round.answer.es);
    setPlays(1);
  }, [round]);

  function next() {
    if (index + 1 >= ROUNDS) return api.finish();
    recent.current = [...recent.current, round.set].slice(-RECENT_SETS);
    setIndex((n) => n + 1);
    setPicked(null);
    setRound(soundRound(recent.current));
  }

  async function contrast() {
    for (const w of round.options) await speak(w.es, SLOW_RATE);
  }

  function choose(es: string) {
    if (picked) return;
    setPicked(es);
    if (es === round.answer.es) {
      sfx.correct(api.combo);
      // Fewer points if they needed to hear it more than twice.
      api.hit(plays > 2 ? FULL_POINTS / 3 : FULL_POINTS);
      setTimeout(next, NEXT_AFTER_RIGHT_MS);
    } else {
      sfx.wrong();
      api.miss();
      contrast();
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        if (!picked) play();
        return;
      }
      if (e.key === "Enter" && picked && picked !== round.answer.es) return next();
      const n = Number(e.key);
      if (n >= 1 && n <= round.options.length) choose(round.options[n - 1].es);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const kind = SOUND_KINDS[round.set.kind];
  const wrong = picked && picked !== round.answer.es;
  return (
    <div>
      <p className="text-center text-sm font-semibold text-muted">
        Sound {index + 1} of {ROUNDS} · {kind.label}
      </p>
      <section key={index} className="card anim-card-in mt-2 flex flex-col items-center p-6 text-center">
        <button
          onClick={play}
          className="btn-3d flex h-20 w-20 items-center justify-center rounded-full bg-sky text-4xl text-white"
          aria-label="Hear it again"
        >
          🔊
        </button>
        <p className="mt-2 text-sm text-muted">{plays >= 2 ? "Tap again for slow" : "Which one did Lola say?"}</p>
        {wrong && (
          <div className="anim-pop mt-4">
            <p className="font-semibold">
              It was <span className="text-olive">{round.answer.es}</span>
            </p>
            <p className="mt-2 rounded-2xl bg-line/60 px-4 py-2 text-sm">💡 {kind.tip}</p>
            <button onClick={contrast} className="mt-2 text-sm font-semibold text-sky">
              🔁 Hear them side by side
            </button>
          </div>
        )}
      </section>
      <ul className={`mt-5 grid gap-3 ${round.options.length === 2 ? "grid-cols-2" : round.options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {round.options.map((w, i) => {
          const state = !picked ? "" : w.es === round.answer.es ? "border-olive bg-olive/15" : w.es === picked ? "anim-shake border-terra bg-terra/10" : "opacity-50";
          return (
            <li key={w.es}>
              <button
                onClick={() => (picked ? speak(w.es) : choose(w.es))}
                className={`btn-3d flex w-full flex-col items-center rounded-2xl border-2 border-line bg-card p-4 ${state}`}
              >
                <span className="hidden text-xs text-muted md:block">{i + 1}</span>
                <span className="text-xl font-bold">{w.es}</span>
                <span className="text-sm text-muted">{w.en}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {wrong && (
        <button onClick={next} className="btn-3d mx-auto mt-5 block rounded-full bg-terra px-8 py-2.5 font-semibold text-white">
          Next
        </button>
      )}
    </div>
  );
}
