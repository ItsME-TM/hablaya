"use client";
import { useEffect, useRef, useState } from "react";
import { weightedShuffle, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { PASS_SCORE, scoreAttempt } from "@/lib/score";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 8;
/** Phrases longer than this are hard to hold in your head while typing. */
const MAX_WORDS = 6;
const FULL_POINTS = 30;
const PEEK_POINTS = 15;
const NEXT_PHRASE_MS = 1300;
/** Slower speech the second time the learner asks to hear it. */
const SLOW_RATE = 0.7;

function pickPhrases(pool: GameItem[]): GameItem[] {
  const short = pool.filter((p) => p.es.split(/\s+/).length <= MAX_WORDS);
  const chosen = weightedShuffle(short.length >= ROUNDS ? short : pool, loadRecent()).slice(0, ROUNDS);
  rememberPlayed(chosen.map((p) => p.es));
  return chosen;
}

/** Dictation: Lola says a phrase, the learner types it. Accents and punctuation don't count (see scoreAttempt). */
export function DictationGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [phrases] = useState(() => pickPhrases(pool));
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [peek, setPeek] = useState(false);
  const [plays, setPlays] = useState(0);
  const [result, setResult] = useState<"right" | "wrong" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const item = phrases[index];

  function play() {
    // Every second replay is slower, for the tricky bits.
    speak(item.es, plays % 2 === 1 ? SLOW_RATE : undefined);
    setPlays((n) => n + 1);
    input.current?.focus();
  }

  // Say each new phrase as it comes up.
  useEffect(() => {
    speak(item.es);
    setPlays(1);
    input.current?.focus();
  }, [item]);

  function next() {
    const n = index + 1;
    if (n >= phrases.length) return api.finish();
    setIndex(n);
    setTyped("");
    setPeek(false);
    setResult(null);
  }

  function check() {
    if (!typed.trim() || result === "right") return;
    const ok = scoreAttempt(item.es, typed) >= PASS_SCORE;
    if (ok) {
      setResult("right");
      sfx.correct(api.combo);
      api.hit(peek ? PEEK_POINTS : FULL_POINTS);
      api.answer(item, true, peek);
      setTimeout(next, NEXT_PHRASE_MS);
      return;
    }
    setResult("wrong");
    sfx.wrong();
    api.miss();
  }

  function giveUp() {
    if (result === "right") return;
    api.miss();
    api.answer(item, false);
    setTyped(item.es);
    setResult("right"); // shows the answer in green, then moves on
    speak(item.es);
    setTimeout(next, NEXT_PHRASE_MS + 600);
  }

  return (
    <div>
      <p className="text-center text-sm font-semibold text-muted">
        Phrase {index + 1} of {phrases.length}
      </p>
      <section key={item.es} className="card anim-card-in mt-2 flex flex-col items-center p-6 text-center">
        <button
          onClick={play}
          className="btn-3d flex h-20 w-20 items-center justify-center rounded-full bg-sky text-4xl text-white"
          aria-label="Hear it again"
        >
          🔊
        </button>
        <p className="mt-2 text-sm text-muted">{plays >= 2 ? "Tap again for slow" : "Tap to hear it again"}</p>
        {peek ? (
          <p className="anim-pop mt-3 text-lg font-semibold">{item.en}</p>
        ) : (
          <button onClick={() => setPeek(true)} className="mt-3 text-sm font-semibold text-terra">
            Peek at the English (half points)
          </button>
        )}
        {result === "wrong" && <p className="anim-pop mt-3 font-semibold text-terra">Not quite. Listen again and fix it.</p>}
      </section>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <input
          ref={input}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            if (result === "wrong") setResult(null);
          }}
          onKeyDown={(e) => {
            // Space in an empty box replays instead of typing a space.
            if (e.key === " " && !typed) {
              e.preventDefault();
              play();
            }
          }}
          placeholder="Type what you hear…"
          lang="es"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={result === "right"}
          className={`flex-1 rounded-full border-2 bg-card px-4 py-3 text-lg outline-none ${
            result === "right" ? "border-olive bg-olive/10" : result === "wrong" ? "anim-shake border-terra" : "border-line focus:border-terra"
          }`}
        />
        <button type="submit" className="btn-3d rounded-full bg-terra px-5 font-semibold text-white">
          Check
        </button>
      </form>
      <button onClick={giveUp} className="mx-auto mt-3 block text-sm font-semibold text-muted">
        Show me the answer
      </button>
    </div>
  );
}
