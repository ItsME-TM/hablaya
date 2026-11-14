"use client";
import { useState } from "react";
import { memoryBonus, memoryDeck, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const PAIRS = 6;

/** Memory Match: flip two cards; a Spanish card and its English meaning stay face up. */
export function MemoryGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [deck] = useState(() => {
    const cards = memoryDeck(pool, PAIRS, loadRecent());
    rememberPlayed(cards.filter((c) => c.lang === "es").map((c) => c.text));
    return cards;
  });
  const [open, setOpen] = useState<number[]>([]); // card ids face up right now (max 2)
  const [matched, setMatched] = useState<Set<number>>(new Set()); // pair numbers found
  const [moves, setMoves] = useState(0);
  const [bad, setBad] = useState(false);
  const pairs = deck.length / 2;

  function flip(id: number) {
    if (open.length === 2 || open.includes(id)) return;
    const card = deck.find((c) => c.id === id)!;
    if (matched.has(card.pair)) return;
    sfx.tap();
    if (card.lang === "es") speak(card.text);
    const now = [...open, id];
    setOpen(now);
    if (now.length < 2) return;

    setMoves((m) => m + 1);
    const [a, b] = now.map((x) => deck.find((c) => c.id === x)!);
    if (a.pair === b.pair) {
      const found = new Set(matched).add(a.pair);
      setTimeout(() => {
        setMatched(found);
        setOpen([]);
        sfx.correct();
        api.hit(10);
        if (found.size === pairs) {
          // Bonus for a quick, tidy game, then finish.
          api.bonus(memoryBonus(pairs, moves + 1, api.elapsed()));
          setTimeout(api.finish, 500);
        }
      }, 350);
    } else {
      setBad(true);
      setTimeout(() => {
        setOpen([]);
        setBad(false);
        sfx.wrong();
        api.miss();
      }, 900);
    }
  }

  return (
    <div>
      <p className="text-sm text-muted">
        Flips: <span className="font-bold text-ink">{moves}</span> · Pairs: {matched.size}/{pairs}
      </p>
      <ul className="mt-3 grid grid-cols-3 gap-3 md:grid-cols-4">
        {deck.map((c) => {
          const up = open.includes(c.id) || matched.has(c.pair);
          const done = matched.has(c.pair);
          return (
            <li key={c.id} className="aspect-[4/3] md:aspect-[5/4]">
              <button
                onClick={() => flip(c.id)}
                disabled={done}
                aria-label={up ? c.text : "Hidden card"}
                className={`btn-3d flex h-full w-full items-center justify-center rounded-2xl border-2 p-2 text-center text-sm font-semibold leading-tight transition-colors md:text-base ${
                  done
                    ? "anim-pop border-olive bg-olive/15 opacity-70"
                    : up
                      ? `${bad && open.includes(c.id) ? "anim-shake border-terra" : "border-saffron"} bg-card`
                      : "border-transparent bg-saffron text-3xl text-white"
                }`}
              >
                {up ? (
                  <span>
                    {c.text}
                    <span className="mt-1 block text-[10px] uppercase tracking-wide text-muted">{c.lang === "es" ? "español" : "english"}</span>
                  </span>
                ) : (
                  "?"
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
