"use client";
import { useEffect, useRef, useState } from "react";
import { createDeck, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { PASS_SCORE, scoreAttempt } from "@/lib/score";
import { speak, useSpeechInput } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { MicFeedback } from "@/components/MicFeedback";
import type { GameApi } from "./GameShell";

/** Speak Sprint: English shown, say (or type) it in Spanish. Skip anything you don't know. */
export function SpeakGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [deck] = useState(() => createDeck(pool, loadRecent(), (i) => rememberPlayed([i.es])));
  const [item, setItem] = useState(() => deck.next());
  const [heard, setHeard] = useState<{ text: string; ok: boolean } | null>(null);
  const [typed, setTyped] = useState("");
  const [peek, setPeek] = useState(false);
  const { listen, stop, state, error, mode, interim, level } = useSpeechInput();
  const input = useRef<HTMLInputElement>(null);
  const listening = state === "listening";

  function next() {
    setItem(deck.next());
    setHeard(null);
    setPeek(false);
    setTyped("");
  }

  function judge(said: string) {
    if (!said.trim()) return;
    const ok = scoreAttempt(item.es, said) >= PASS_SCORE;
    setHeard({ text: said, ok });
    if (ok) {
      sfx.correct();
      api.hit(peek ? 10 : 20);
      api.answer(item, true, peek); // failed tries before this may be the mic mishearing: only the result counts
      setTimeout(next, 700);
    } else {
      sfx.wrong();
      api.miss();
    }
  }

  function skip() {
    api.miss();
    api.answer(item, false);
    speak(item.es);
    next();
  }

  async function onMic() {
    if (listening) return stop();
    judge(await listen());
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <section key={item.es} className="card anim-card-in p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">Say it in Spanish</p>
        <p className="mt-2 text-3xl font-bold leading-tight md:text-4xl">{item.en}</p>
        {peek ? (
          <p className="anim-pop mt-3 text-lg text-muted">{item.es}</p>
        ) : (
          <button onClick={() => setPeek(true)} className="mt-3 text-sm font-semibold text-terra">
            Peek (half points)
          </button>
        )}
        {heard && (
          <p className={`anim-pop mt-3 font-semibold ${heard.ok ? "text-olive" : "text-terra"}`}>
            {heard.ok ? "✓ " : "✗ "}&ldquo;{heard.text}&rdquo;{!heard.ok && " — try again or skip"}
          </p>
        )}
      </section>

      <div className="mt-6 flex flex-col items-center">
        {mode !== "none" && (
          <button
            onClick={onMic}
            disabled={state === "processing"}
            className={`btn-3d flex h-20 w-20 items-center justify-center rounded-full bg-terra text-4xl text-white disabled:opacity-60 ${listening ? "listening" : ""}`}
            aria-label={listening ? "Stop" : "Speak"}
          >
            {state === "processing" ? "…" : listening ? "■" : "🎤"}
          </button>
        )}
        <MicFeedback listening={listening} mode={mode} interim={interim} level={level} className="mt-3" />
        {error && <p className="mt-2 text-sm text-terra">{error}</p>}
      </div>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          judge(typed);
          setTyped("");
          input.current?.focus();
        }}
      >
        <input
          ref={input}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="…or type it"
          lang="es"
          autoComplete="off"
          className="flex-1 rounded-full border border-line bg-card px-4 py-3 outline-none focus:border-terra"
        />
        <button type="button" onClick={skip} className="rounded-full border border-line px-4 font-semibold text-muted">
          Skip
        </button>
      </form>
    </div>
  );
}
