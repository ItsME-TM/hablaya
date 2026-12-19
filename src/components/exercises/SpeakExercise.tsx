"use client";
import { useEffect, useState } from "react";
import { speak, useSpeechInput } from "@/lib/speech";
import type { DrillItem } from "@/lib/exercises";
import { MicFeedback } from "@/components/MicFeedback";
import { MemoryHooks } from "@/components/MemoryHooks";
import { SwapIcon, SwapText } from "@/components/Motion";
import type { AnswerFn } from "./types";

/** Hear a phrase and say it back. `intro` shows the Spanish; otherwise it's recall from English. */
export function SpeakExercise({ item, intro, disabled, onAnswer }: { item: DrillItem; intro: boolean; disabled: boolean; onAnswer: AnswerFn }) {
  const [revealed, setRevealed] = useState(intro);
  const [typed, setTyped] = useState("");
  const { listen, stop, state, error, mode, interim, level } = useSpeechInput();
  const listening = state === "listening";

  useEffect(() => {
    if (intro) speak(item.es);
  }, [item, intro]);

  useEffect(() => {
    if (disabled) setRevealed(true);
  }, [disabled]);

  async function onMic() {
    if (listening) return stop();
    const text = await listen();
    if (text) onAnswer(text, "speak");
  }

  return (
    <div>
      <p className="text-sm font-semibold text-muted">{intro ? "New phrase · say it out loud" : "Say this in Spanish"}</p>
      <section className="card mt-3 p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">{item.en}</p>
        {revealed ? (
          <p className="anim-text-reveal mt-3 text-3xl font-bold leading-tight">{item.es}</p>
        ) : (
          <button onClick={() => setRevealed(true)} className="mt-3 text-lg font-semibold text-terra">
            Tap to peek
          </button>
        )}
        {item.note && <p className="mt-2 text-sm text-muted">{item.note}</p>}
        {/* New phrase: hook it to English you already know. */}
        {intro && <MemoryHooks item={item} className="mx-auto mt-3 w-fit max-w-full text-left" />}
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={() => speak(item.es)} className="btn-3d rounded-full border border-line bg-card px-4 py-2 text-sm font-medium">
            🔊 Listen
          </button>
          <button onClick={() => speak(item.es, 0.6)} className="btn-3d rounded-full border border-line bg-card px-4 py-2 text-sm font-medium">
            🐢 Slow
          </button>
        </div>
      </section>

      {!disabled && (
        <section className="mt-6 flex flex-col items-center">
          {mode !== "none" && (
            <button
              onClick={onMic}
              disabled={state === "processing"}
              className={`btn-3d flex h-24 w-24 items-center justify-center rounded-full bg-terra text-4xl text-white disabled:opacity-60 ${listening ? "listening" : ""}`}
              aria-label={listening ? "Stop" : "Speak"}
            >
              <SwapIcon icon={state === "processing" ? "…" : listening ? "■" : "🎤"} />
            </button>
          )}
          <MicFeedback listening={listening} mode={mode} interim={interim} level={level} className="mt-3" />
          <p className="mt-2 text-sm text-muted">
            <SwapText
              text={listening ? "Listening… tap to stop" : state === "processing" ? "Checking…" : "Tap and say it out loud"}
              className={state === "processing" ? "shimmer-text" : ""}
            />
          </p>
          {error && <p className="mt-2 text-center text-sm text-terra">{error}</p>}
          <form
            className="mt-5 flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) onAnswer(typed, "type");
            }}
          >
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="…or type it"
              lang="es"
              autoCapitalize="off"
              className="flex-1 rounded-full border border-line bg-card px-4 py-2.5 outline-none focus:border-terra"
            />
            <button disabled={!typed.trim()} className="btn-3d rounded-full bg-ink px-4 font-semibold text-paper disabled:opacity-40">
              Check
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
