/** Mini crossword: words from the learner's phrases (topped up with everyday nouns) laid out on a small grid. */
import { letterKey, weightedShuffle, type GameItem } from "./games.ts";
import { NOUNS } from "./gender.ts";

export const GRID_SIZE = 9;
export const WORDS_PER_PUZZLE = 7;
const MIN_LETTERS = 3;
/** Layouts tried; the one with the most words is used. */
const ATTEMPTS = 12;

export type CrosswordWord = {
  /** As learned ("teléfono"), with its accents. */
  word: string;
  clue: string;
  /** The phrase it comes from, for word memory. Null for the everyday nouns. */
  item: GameItem | null;
  row: number;
  col: number;
  down: boolean;
  /** The number in its first square (an across and a down word can share one). */
  number: number;
};
type Candidate = Pick<CrosswordWord, "word" | "clue" | "item">;

/** The word a phrase teaches when it is a single word, with or without an article ("la mochila" -> "mochila"). */
function singleWord(es: string): string | null {
  const word = es.replace(/[¿?¡!.,;:]/g, "").trim().replace(/^(el|la|los|las|un|una|unos|unas)\s+/i, "");
  return /^\p{L}+$/u.test(word) && word.length >= MIN_LETTERS && word.length <= GRID_SIZE ? word.toLocaleLowerCase("es") : null;
}

/** Words that can go in the puzzle: the learner's own first, then everyday nouns. */
export function crosswordCandidates(pool: GameItem[], recent: ReadonlySet<string> = new Set()): Candidate[] {
  const own = weightedShuffle(pool, recent).flatMap((item) => {
    const word = singleWord(item.es);
    return word ? [{ word, clue: item.en, item }] : [];
  });
  const extra = weightedShuffle(NOUNS.map((noun) => ({ es: noun.word, en: noun.en })), recent)
    .filter(({ es }) => es.length >= MIN_LETTERS && es.length <= GRID_SIZE)
    .map(({ es, en }) => ({ word: es, clue: en, item: null }));
  return [...new Map([...own, ...extra].reverse().map((c) => [c.word, c])).values()].reverse();
}

export const cellKey = (row: number, col: number) => `${row},${col}`;

/** The squares of a word, in order. */
export function wordCells({ word, row, col, down }: Pick<CrosswordWord, "word" | "row" | "col" | "down">): string[] {
  return [...word].map((_, i) => cellKey(down ? row + i : row, down ? col : col + i));
}

type Placed = Omit<CrosswordWord, "number">;

/** How many letters a word would share there, or null when it doesn't fit by crossword rules. */
function crossings(cells: Map<string, string>, word: string, row: number, col: number, down: boolean): number | null {
  const at = (i: number, side = 0) => (down ? cells.get(cellKey(row + i, col + side)) : cells.get(cellKey(row + side, col + i)));
  const end = (down ? row : col) + word.length;
  if (row < 0 || col < 0 || end > GRID_SIZE || (down ? col : row) >= GRID_SIZE) return null;
  if (at(-1) || at(word.length)) return null; // would run into another word
  let shared = 0;
  for (let i = 0; i < word.length; i++) {
    const there = at(i);
    if (there) {
      if (there !== letterKey(word[i])) return null;
      shared++;
    } else if (at(i, -1) || at(i, 1)) return null; // would sit right beside another word
  }
  return shared === word.length ? null : shared;
}

function layOut(candidates: Candidate[], random: () => number): Placed[] {
  const cells = new Map<string, string>();
  const placed: Placed[] = [];
  const put = (candidate: Candidate, row: number, col: number, down: boolean) => {
    const word = { ...candidate, row, col, down };
    wordCells(word).forEach((key, i) => cells.set(key, letterKey(candidate.word[i])));
    placed.push(word);
  };

  for (const candidate of candidates) {
    if (placed.length >= WORDS_PER_PUZZLE) break;
    const { word } = candidate;
    if (placed.length === 0) {
      put(candidate, Math.floor(GRID_SIZE / 2), Math.floor((GRID_SIZE - word.length) / 2), false);
      continue;
    }
    const spots: { row: number; col: number; down: boolean; shared: number }[] = [];
    for (const down of [true, false]) {
      for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
          const shared = crossings(cells, word, row, col, down);
          if (shared) spots.push({ row, col, down, shared });
        }
      }
    }
    if (spots.length === 0) continue;
    const most = Math.max(...spots.map((s) => s.shared));
    const best = spots.filter((s) => s.shared === most);
    const spot = best[Math.floor(random() * best.length)];
    put(candidate, spot.row, spot.col, spot.down);
  }
  return placed;
}

/** A new puzzle, numbered like a printed one: left to right, top to bottom. */
export function buildCrossword(pool: GameItem[], recent: ReadonlySet<string> = new Set(), random = Math.random): CrosswordWord[] {
  let best: Placed[] = [];
  for (let i = 0; i < ATTEMPTS && best.length < WORDS_PER_PUZZLE; i++) {
    const layout = layOut(crosswordCandidates(pool, recent), random);
    if (layout.length > best.length) best = layout;
  }
  const starts = [...new Set(best.map((w) => w.row * GRID_SIZE + w.col))].sort((a, b) => a - b);
  return best
    .map((w) => ({ ...w, number: starts.indexOf(w.row * GRID_SIZE + w.col) + 1 }))
    .sort((a, b) => Number(a.down) - Number(b.down) || a.number - b.number);
}
