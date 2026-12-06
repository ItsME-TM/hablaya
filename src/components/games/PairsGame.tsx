"use client";
import { useState } from "react";
import { PAIR_BOARD_SIZE, pairBoard, type GameItem } from "@/lib/games";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const CLEAR_BONUS = 20;
const MISS_PENALTY_SECONDS = 2;
const MISMATCH_FLASH_MS = 450;

type Side = "es" | "en";
type Selection = { side: Side; es: string } | null;

function newBoard(pool: GameItem[]) {
  const board = pairBoard(pool, PAIR_BOARD_SIZE, loadRecent());
  rememberPlayed(board.left.map((i) => i.es));
  return board;
}

/** Pair Pop: a Spanish column and an English column; tap matching pairs to pop them. Clear the board for a bonus. */
export function PairsGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [board, setBoard] = useState(() => newBoard(pool));
  const [boardNumber, setBoardNumber] = useState(0);
  const [selected, setSelected] = useState<Selection>(null);
  const [popped, setPopped] = useState<Set<string>>(() => new Set());
  const [mismatch, setMismatch] = useState<{ es: string; en: string } | null>(null);

  function tap(side: Side, item: GameItem) {
    if (popped.has(item.es) || mismatch) return;
    if (!selected || selected.side === side) {
      sfx.tap();
      setSelected({ side, es: item.es });
      return;
    }

    // One from each side: is it the same phrase?
    const spanish = side === "es" ? item.es : selected.es;
    const englishOf = side === "en" ? item.es : selected.es; // the phrase whose English was tapped
    setSelected(null);
    const spanishItem = board.left.find((i) => i.es === spanish)!;

    if (spanish !== englishOf) {
      sfx.wrong();
      api.miss(MISS_PENALTY_SECONDS);
      const englishItem = board.right.find((i) => i.es === englishOf)!;
      setMismatch({ es: spanish, en: englishItem.es });
      setTimeout(() => setMismatch(null), MISMATCH_FLASH_MS);
      return;
    }

    sfx.correct(api.combo);
    api.hit();
    api.answer(spanishItem, true);
    const nowPopped = new Set(popped).add(spanish);
    setPopped(nowPopped);
    if (nowPopped.size < board.left.length) return;

    // Board cleared: bonus and a fresh board.
    api.bonus(CLEAR_BONUS);
    setTimeout(() => {
      setBoard(newBoard(pool));
      setPopped(new Set());
      setBoardNumber((n) => n + 1);
    }, 300);
  }

  function cardClass(side: Side, item: GameItem) {
    if (popped.has(item.es)) return "pointer-events-none scale-90 border-olive bg-olive/15 opacity-0";
    const isMismatch = mismatch && (side === "es" ? mismatch.es === item.es : mismatch.en === item.es);
    if (isMismatch) return "anim-shake border-terra bg-terra/10";
    if (selected?.side === side && selected.es === item.es) return "border-terra bg-terra/10";
    return "border-line bg-card";
  }

  return (
    <div>
      <p className="text-center text-sm font-semibold text-muted">
        Board {boardNumber + 1} · {popped.size}/{board.left.length} popped
      </p>
      <div key={boardNumber} className="anim-card-in mt-3 grid grid-cols-2 gap-3">
        <ul className="flex flex-col gap-2">
          {board.left.map((item) => (
            <li key={item.es}>
              <button
                onClick={() => tap("es", item)}
                className={`btn-3d min-h-14 w-full rounded-2xl border-2 px-3 py-2 text-base font-semibold transition-all duration-300 ${cardClass("es", item)}`}
              >
                {item.es}
              </button>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-2">
          {board.right.map((item) => (
            <li key={item.es}>
              <button
                onClick={() => tap("en", item)}
                className={`btn-3d min-h-14 w-full rounded-2xl border-2 px-3 py-2 text-base transition-all duration-300 ${cardClass("en", item)}`}
              >
                {item.en}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
