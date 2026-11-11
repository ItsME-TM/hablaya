"use client";
import { useEffect, useState } from "react";
import { speak } from "@/lib/speech";
import type { DrillItem } from "@/lib/exercises";
import type { AnswerFn } from "./types";

/** Hear it, type what you heard. Accents and punctuation don't matter. */
export function ListenExercise({ item, disabled, onAnswer }: { item: DrillItem; disabled: boolean; onAnswer: AnswerFn }) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    speak(item.es);
  }, [item]);

  return (
    <div>
      <p className="text-sm font-semibold text-muted">Type what you hear</p>
      <div className="mt-6 flex justify-center gap-4">
        <button
          onClick={() => speak(item.es)}
          className="btn-3d flex h-24 w-24 items-center justify-center rounded-3xl bg-terra text-4xl text-white"
          aria-label="Play again"
        >
          🔊
        </button>
        <button
          onClick={() => speak(item.es, 0.55)}
          className="btn-3d flex h-16 w-16 items-center justify-center self-end rounded-2xl border border-line bg-card text-2xl"
          aria-label="Play slowly"
        >
          🐢
        </button>
      </div>
      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) onAnswer(typed, "listen");
        }}
      >
        <textarea
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Escribe en español…"
          lang="es"
          rows={2}
          autoCapitalize="off"
          disabled={disabled}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (typed.trim()) onAnswer(typed, "listen");
            }
          }}
          className="w-full resize-none rounded-2xl border-2 border-line bg-card p-4 text-lg outline-none focus:border-terra"
        />
        {!disabled && (
          <button disabled={!typed.trim()} className="btn-3d mt-4 w-full rounded-2xl bg-terra py-3 font-semibold text-white disabled:opacity-40">
            Check
          </button>
        )}
      </form>
    </div>
  );
}
