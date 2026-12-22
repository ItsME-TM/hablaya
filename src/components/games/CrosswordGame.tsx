"use client";
import { useEffect, useMemo, useState } from "react";
import { GRID_SIZE, buildCrossword, cellKey, wordCells, type CrosswordWord } from "@/lib/crossword";
import { loadRecent, rememberPlayed } from "@/lib/gameRecent";
import { PINATA_KEYS, letterKey, type GameItem } from "@/lib/games";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const POINTS_PER_WORD = 20;
const POINTS_WITH_HINT = 5;
const FINISH_MS = 1400;

/** Mini crossword: English clues, Spanish answers. Accents are filled in; ñ counts as its own letter. */
export function CrosswordGame({ pool, api }: { pool: GameItem[]; api: GameApi }) {
  const [words] = useState(() => {
    const puzzle = buildCrossword(pool, loadRecent());
    rememberPlayed(puzzle.map((w) => w.item?.es ?? w.word));
    return puzzle;
  });
  /** Every square: its letter as written and the number in its corner. */
  const squares = useMemo(() => {
    const map = new Map<string, { letter: string; number?: number }>();
    for (const w of words) {
      wordCells(w).forEach((key, i) => {
        const before = map.get(key);
        map.set(key, { letter: before?.letter ?? w.word[i], number: i === 0 ? w.number : before?.number });
      });
    }
    return map;
  }, [words]);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [solved, setSolved] = useState<ReadonlySet<CrosswordWord>>(new Set());
  const [hinted, setHinted] = useState<ReadonlySet<CrosswordWord>>(new Set());
  const [wrongWord, setWrongWord] = useState<CrosswordWord | null>(null);
  const [active, setActive] = useState(words[0]);
  const [cursor, setCursor] = useState(0);

  const locked = useMemo(() => new Set([...solved].flatMap(wordCells)), [solved]);
  const activeCells = wordCells(active);

  function select(word: CrosswordWord, at?: number) {
    const cells = wordCells(word);
    const firstEmpty = cells.findIndex((key) => !typed[key]);
    setActive(word);
    setCursor(at ?? Math.max(0, firstEmpty));
  }

  function tapSquare(key: string) {
    const here = words.filter((w) => wordCells(w).includes(key));
    // A second tap on a crossing square switches between across and down.
    const word = here.includes(active) && here.length > 1 && activeCells[cursor] === key ? here.find((w) => w !== active)! : here.includes(active) ? active : here[0];
    select(word, wordCells(word).indexOf(key));
  }

  /** Puts a letter in a square, then checks every word it completes. */
  function put(key: string, letter: string, withHint: boolean) {
    if (locked.has(key)) return moveOn(typed);
    const now = { ...typed, [key]: letter };
    setTyped(now);
    const hints = withHint ? new Set(hinted).add(active) : hinted;
    setHinted(hints);

    const full = words.filter((w) => !solved.has(w) && wordCells(w).includes(key) && wordCells(w).every((k) => now[k]));
    const right = full.filter((w) => wordCells(w).every((k, i) => now[k] === letterKey(w.word[i])));
    if (right.length === 0) {
      if (full.includes(active)) {
        setWrongWord(active);
        sfx.wrong();
        api.miss();
        setTimeout(() => setWrongWord(null), 600);
      } else sfx.tap();
      return moveOn(now);
    }

    const done = new Set([...solved, ...right]);
    setSolved(done);
    sfx.correct(api.combo);
    speak(right[0].word);
    for (const w of right) {
      api.hit(hints.has(w) ? POINTS_WITH_HINT : POINTS_PER_WORD);
      if (w.item) api.answer(w.item, true, hints.has(w));
    }
    const next = words.find((w) => !done.has(w));
    if (!next) {
      setTimeout(api.finish, FINISH_MS);
      return;
    }
    if (!done.has(active)) return moveOn(now);
    setActive(next);
    setCursor(Math.max(0, wordCells(next).findIndex((k) => !now[k])));
  }

  /** The next empty square of the word, or simply the next one. */
  function moveOn(letters: Record<string, string>) {
    const empty = activeCells.findIndex((key, i) => i > cursor && !letters[key]);
    setCursor(empty >= 0 ? empty : Math.min(cursor + 1, activeCells.length - 1));
  }

  function erase() {
    const at = typed[activeCells[cursor]] && !locked.has(activeCells[cursor]) ? cursor : Math.max(0, cursor - 1);
    const key = activeCells[at];
    if (!locked.has(key)) setTyped((letters) => ({ ...letters, [key]: "" }));
    setCursor(at);
  }

  function hint() {
    const at = activeCells.findIndex((key, i) => typed[key] !== letterKey(active.word[i]));
    if (at >= 0) put(activeCells[at], letterKey(active.word[at]), true);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace") {
        e.preventDefault();
        return erase();
      }
      if (e.key.length !== 1) return;
      const letter = letterKey(e.key);
      if (PINATA_KEYS.includes(letter)) put(activeCells[cursor], letter, false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Only the rows and columns in use, so the squares are as big as they can be.
  const spots = [...squares.keys()].map((key) => key.split(",").map(Number));
  const top = Math.min(...spots.map(([row]) => row));
  const left = Math.min(...spots.map(([, col]) => col));
  const rows = Math.max(...spots.map(([row]) => row)) - top + 1;
  const cols = Math.max(...spots.map(([, col]) => col)) - left + 1;

  return (
    <div>
      <div
        className="mx-auto grid gap-1"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: `${(cols / GRID_SIZE) * 24}rem` }}
      >
        {Array.from({ length: rows * cols }, (_, i) => {
          const key = cellKey(top + Math.floor(i / cols), left + (i % cols));
          const square = squares.get(key);
          if (!square) return <span key={key} />;
          const inActive = activeCells.includes(key);
          const isCursor = activeCells[cursor] === key;
          const look = locked.has(key)
            ? "border-olive bg-olive/20"
            : isCursor
              ? "border-terra bg-terra/15"
              : inActive
                ? "border-saffron bg-saffron/20"
                : "border-line bg-card";
          return (
            <button
              key={key}
              onClick={() => tapSquare(key)}
              aria-label={`Row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}${typed[key] ? `, ${typed[key]}` : ", empty"}`}
              className={`relative flex aspect-square items-center justify-center rounded-md border-2 text-lg font-bold uppercase ${look} ${
                wrongWord && inActive ? "anim-shake text-terra" : ""
              }`}
            >
              {square.number && <span className="absolute left-0.5 top-0 text-[9px] font-semibold leading-tight text-muted">{square.number}</span>}
              {locked.has(key) ? square.letter : typed[key]}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-line/60 px-4 py-2.5">
        <p className="min-w-0 font-semibold">
          {active.number} {active.down ? "↓" : "→"} {active.clue} <span className="font-normal text-muted">({active.word.length})</span>
        </p>
        <button onClick={hint} disabled={solved.has(active)} className="shrink-0 text-sm font-semibold text-terra disabled:opacity-40">
          💡 Letter
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5 sm:grid-cols-10">
        {PINATA_KEYS.map((letter) => (
          <button
            key={letter}
            onClick={() => put(activeCells[cursor], letter, false)}
            className="btn-3d rounded-xl border-2 border-line bg-card py-2 text-lg font-bold uppercase"
          >
            {letter}
          </button>
        ))}
        <button onClick={erase} aria-label="Delete a letter" className="btn-3d rounded-xl border-2 border-line bg-card py-2 text-lg font-bold">
          ⌫
        </button>
      </div>

      <ul className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
        {words.map((w) => (
          <li key={w.word}>
            <button
              onClick={() => select(w)}
              className={`w-full rounded-xl px-3 py-1.5 text-left ${w === active ? "bg-saffron/25 font-semibold" : ""} ${solved.has(w) ? "text-muted line-through" : ""}`}
            >
              {w.number} {w.down ? "↓" : "→"} {w.clue}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
