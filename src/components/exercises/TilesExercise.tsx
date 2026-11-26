"use client";
import { useEffect, useState } from "react";
import { sfx } from "@/lib/sfx";
import type { DrillItem } from "@/lib/exercises";
import type { AnswerFn } from "./types";

function isOwnKeyTarget(target: EventTarget | null) {
  return target instanceof HTMLButtonElement || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** Build the Spanish sentence by tapping word tiles in order. */
export function TilesExercise({ item, tiles, disabled, onAnswer }: { item: DrillItem; tiles: string[]; disabled: boolean; onAnswer: AnswerFn }) {
  // Indexes into `tiles`, so repeated words work.
  const [chosen, setChosen] = useState<number[]>([]);

  const add = (i: number) => {
    if (disabled) return;
    sfx.tap();
    setChosen((c) => [...c, i]);
  };
  const remove = (i: number) => {
    if (disabled) return;
    sfx.tap();
    setChosen((c) => c.filter((x) => x !== i));
  };

  // Keyboard: Backspace takes back the last tile, Enter checks.
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (isOwnKeyTarget(e.target)) return;
      if (e.key === "Backspace" && chosen.length) {
        e.preventDefault();
        sfx.tap();
        setChosen((c) => c.slice(0, -1));
        return;
      }
      if (e.key === "Enter" && chosen.length) {
        e.preventDefault();
        onAnswer(chosen.map((i) => tiles[i]).join(" "), "tiles", { exact: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, chosen, tiles, onAnswer]);

  return (
    <div>
      <p className="text-sm font-semibold text-muted">Build it in Spanish</p>
      <h2 className="mt-2 text-2xl font-bold">“{item.en}”</h2>

      <div className="mt-5 flex min-h-[64px] flex-wrap content-start gap-2 border-b-2 border-line pb-3">
        {chosen.map((i) => (
          <button key={i} onClick={() => remove(i)} className="btn-3d anim-pop rounded-xl border border-line bg-card px-3 py-2 font-medium">
            {tiles[i]}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((t, i) => {
          const used = chosen.includes(i);
          return (
            <button
              key={i}
              disabled={used || disabled}
              onClick={() => add(i)}
              className={`rounded-xl border border-line px-3 py-2 font-medium ${used ? "bg-line text-transparent" : "btn-3d bg-card"}`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {!disabled && (
        <button
          disabled={!chosen.length}
          onClick={() => onAnswer(chosen.map((i) => tiles[i]).join(" "), "tiles", { exact: true })}
          className="btn-3d mt-8 w-full rounded-2xl bg-terra py-3 font-semibold text-white disabled:opacity-40"
        >
          Check
        </button>
      )}
    </div>
  );
}
