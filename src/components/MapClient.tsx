"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MAP_LINKS, MAP_PARTS, mapPartById } from "@/data/spanishMap";
import { loadMethod, saveMethod, today } from "@/lib/method";
import { sfx } from "@/lib/sfx";

type Mode = "read" | "redraw";

/**
 * The map in two modes: "read" shows every part (what, why, hook, units, links); "redraw" hides the names so the
 * learner recalls each part from its emoji and links, then reveals and marks it ("Recall, don't reread").
 */
export function MapClient() {
  const [mode, setMode] = useState<Mode>("read");
  const [revealed, setRevealed] = useState<Record<string, "got" | "missed">>({});
  const [lastRedraw, setLastRedraw] = useState<{ day: string; score: number } | null>(null);

  useEffect(() => {
    const redraws = Object.entries(loadMethod().mapRedraws).sort(([a], [b]) => b.localeCompare(a));
    if (redraws[0]) setLastRedraw({ day: redraws[0][0], score: redraws[0][1] });
  }, []);

  const marked = Object.keys(revealed).length;
  const got = Object.values(revealed).filter((v) => v === "got").length;
  const finished = mode === "redraw" && marked === MAP_PARTS.length;

  function mark(id: string, result: "got" | "missed") {
    if (result === "got") sfx.correct(1);
    else sfx.tap();
    const next = { ...revealed, [id]: result };
    setRevealed(next);
    if (Object.keys(next).length === MAP_PARTS.length) {
      const score = Object.values(next).filter((v) => v === "got").length;
      const store = loadMethod();
      saveMethod({ ...store, mapRedraws: { ...store.mapRedraws, [today()]: score } });
      setLastRedraw({ day: today(), score });
      sfx.complete();
    }
  }

  function startRedraw() {
    sfx.tap();
    setRevealed({});
    setMode("redraw");
  }

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-line/50 p-1.5">
        <button
          onClick={() => setMode("read")}
          aria-pressed={mode === "read"}
          className={`rounded-xl py-2 text-sm font-bold ${mode === "read" ? "bg-card text-terra shadow-sm" : "text-muted"}`}
        >
          📖 Read the map
        </button>
        <button
          onClick={startRedraw}
          aria-pressed={mode === "redraw"}
          className={`rounded-xl py-2 text-sm font-bold ${mode === "redraw" ? "bg-card text-terra shadow-sm" : "text-muted"}`}
        >
          🧠 Redraw from memory
        </button>
      </div>

      {mode === "redraw" && (
        <p className="anim-rise mt-3 text-sm text-muted">
          For each emoji, say the part&apos;s name and what it does <b>before</b> you reveal it. Be honest: a miss shows
          you where the gap is. {lastRedraw && `Last time: ${lastRedraw.score}/${MAP_PARTS.length} (${lastRedraw.day}).`}
        </p>
      )}

      {finished && (
        <section className="card anim-pop mt-3 p-4 text-center">
          <p className="text-3xl font-bold text-olive">
            {got}/{MAP_PARTS.length}
          </p>
          <p className="text-sm text-muted">
            {got === MAP_PARTS.length ? "You can draw the whole map from memory. ¡Perfecto!" : "Read the parts you missed, then redraw it again next month."}
          </p>
        </section>
      )}

      <ul className="mt-4 grid min-w-0 gap-3 md:grid-cols-2">
        {MAP_PARTS.map((part, index) => {
          const hidden = mode === "redraw" && !revealed[part.id];
          const outgoing = MAP_LINKS.filter((link) => link.from === part.id);
          return (
            <li key={part.id} className="card anim-rise min-w-0 p-4" style={{ animationDelay: `${index * 0.04}s` }}>
              <div className="flex items-center gap-3">
                <span className="text-3xl" aria-hidden>
                  {part.emoji}
                </span>
                <h2 className="min-w-0 text-lg font-bold">{hidden ? "? ? ?" : part.title}</h2>
                {mode === "redraw" && revealed[part.id] && (
                  <span className={`ml-auto text-sm font-bold ${revealed[part.id] === "got" ? "text-olive" : "text-terra"}`}>
                    {revealed[part.id] === "got" ? "✓ Knew it" : "Gap found"}
                  </span>
                )}
              </div>

              {hidden ? (
                <div className="mt-3 flex gap-2">
                  <button onClick={() => mark(part.id, "got")} className="btn-3d flex-1 rounded-full bg-olive py-2 text-sm font-bold text-white">
                    I knew it
                  </button>
                  <button onClick={() => mark(part.id, "missed")} className="btn-3d flex-1 rounded-full border border-line bg-card py-2 text-sm font-semibold">
                    I didn&apos;t
                  </button>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm">{part.what}</p>
                  <p className="mt-2 text-sm">
                    <b className="text-terra">Why?</b> {part.why}
                  </p>
                  <p className="mt-2 text-sm">
                    <b className="text-lavender">🪝 Hook:</b> {part.hook}
                  </p>
                  <p className="mt-2 rounded-xl bg-line/50 px-3 py-2 text-sm">
                    <b>{part.example.es}</b> <span className="text-muted">· {part.example.en}</span>
                  </p>
                  {outgoing.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1 text-sm text-muted">
                      {outgoing.map((link) => (
                        <li key={link.to}>
                          → <b className="text-ink">{mapPartById(link.to)?.title}</b>: {link.label}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 flex flex-wrap gap-1.5">
                    {part.units.map((unit) => (
                      <Link key={unit} href={`/learn/guide/${unit}`} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">
                        Unit {unit}
                      </Link>
                    ))}
                  </p>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
