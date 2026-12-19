"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LEARNED_CHECKLIST, loadMethod, saveMethod } from "@/lib/method";
import { sfx } from "@/lib/sfx";
import { DrawMark } from "@/components/Motion";

/** "Before you call a topic learned": the learner's own honest check for one unit, kept on this device. */
export function UnitChecklist({ unit }: { unit: number }) {
  const [ticked, setTicked] = useState<string[]>([]);

  useEffect(() => {
    setTicked(loadMethod().checklist[unit] ?? []);
  }, [unit]);

  function toggle(id: string) {
    const store = loadMethod();
    const current = store.checklist[unit] ?? [];
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    if (!current.includes(id)) sfx.correct(1);
    saveMethod({ ...store, checklist: { ...store.checklist, [unit]: next } });
    setTicked(next);
    if (next.length === LEARNED_CHECKLIST.length) sfx.complete();
  }

  const allDone = ticked.length === LEARNED_CHECKLIST.length;
  return (
    <section className="card mt-6 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">✅ Before you call this unit learned</h2>
        <p className={`shrink-0 text-sm font-bold ${allDone ? "text-olive" : "text-muted"}`}>
          {ticked.length}/{LEARNED_CHECKLIST.length}
        </p>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {LEARNED_CHECKLIST.map((item) => {
          const done = ticked.includes(item.id);
          return (
            <li key={item.id} className="flex min-w-0 items-center gap-3">
              <button
                onClick={() => toggle(item.id)}
                aria-pressed={done}
                aria-label={item.text}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-150 ${
                  done ? "anim-mark-badge border-olive bg-olive text-white" : "border-line"
                }`}
              >
                {done && <DrawMark kind="check" className="h-4 w-4" />}
              </button>
              <span className={`min-w-0 flex-1 text-sm transition-colors duration-200 ${done ? "text-muted line-through" : ""}`}>{item.text}</span>
              {item.href && !done && (
                <Link href={item.href} className="shrink-0 text-xs font-bold text-terra">
                  Go →
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {allDone && <p className="anim-pop mt-3 text-center font-bold text-olive">🎉 This unit is part of your web now.</p>}
    </section>
  );
}
