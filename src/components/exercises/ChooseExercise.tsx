"use client";
import { useState } from "react";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { DrillItem } from "@/lib/exercises";
import type { AnswerFn } from "./types";

/** Pick the right Spanish phrase for the English prompt. */
export function ChooseExercise({ item, options, disabled, onAnswer }: { item: DrillItem; options: string[]; disabled: boolean; onAnswer: AnswerFn }) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <div>
      <p className="text-sm font-semibold text-muted">Choose the right translation</p>
      <h2 className="mt-2 text-2xl font-bold">“{item.en}”</h2>
      <div className="mt-5 grid gap-3">
        {options.map((o, i) => {
          const isPicked = picked === o;
          const showRight = disabled && o === item.es;
          const showWrong = disabled && isPicked && o !== item.es;
          return (
            <button
              key={o}
              disabled={disabled}
              onClick={() => {
                sfx.tap();
                setPicked(o);
                speak(o);
              }}
              className={`btn-3d flex items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left text-lg font-medium ${
                showRight ? "border-olive text-olive" : showWrong ? "border-terra text-terra" : isPicked ? "border-terra" : "border-line"
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-sm text-muted">{i + 1}</span>
              {o}
            </button>
          );
        })}
      </div>
      {!disabled && (
        <button
          disabled={!picked}
          onClick={() => picked && onAnswer(picked, "choose", { exact: true })}
          className="btn-3d mt-6 w-full rounded-2xl bg-terra py-3 font-semibold text-white disabled:opacity-40"
        >
          Check
        </button>
      )}
    </div>
  );
}
