/** Search, filters and sorting for My words. Pure functions. */
import { PASS_SCORE, normalize } from "./score.ts";

export type MyWord = {
  term: string;
  translation: string;
  repetitions: number;
  times_correct: number;
  times_wrong: number;
  last_score: number | null;
  next_review: string;
  created_at: string;
};

export type WordFilter = "all" | "due" | "tricky" | "learning" | "mastered";
export const WORD_FILTERS: { id: WordFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "due", label: "Due now" },
  { id: "tricky", label: "Tricky" },
  { id: "learning", label: "Learning" },
  { id: "mastered", label: "Mastered" },
];

export type WordSort = "mastery" | "weakest" | "newest" | "az";
export const WORD_SORTS: { id: WordSort; label: string }[] = [
  { id: "mastery", label: "Best known" },
  { id: "weakest", label: "Weakest" },
  { id: "newest", label: "Newest" },
  { id: "az", label: "A to Z" },
];

export const MASTERY_MAX = 5;
/** 0–5, from how many reviews in a row went well. */
export const mastery = (w: Pick<MyWord, "repetitions">) => Math.min(MASTERY_MAX, w.repetitions);
export const isDue = (w: Pick<MyWord, "next_review">, now: number) => Date.parse(w.next_review) <= now;
/** Missed last time, or missed at least as often as it went well. */
export const isTricky = (w: MyWord) => w.times_wrong > 0 && ((w.last_score ?? 100) < PASS_SCORE || w.times_wrong >= w.times_correct);

function matches(w: MyWord, filter: WordFilter, now: number): boolean {
  if (filter === "due") return isDue(w, now);
  if (filter === "tricky") return isTricky(w);
  if (filter === "learning") return mastery(w) < MASTERY_MAX;
  if (filter === "mastered") return mastery(w) === MASTERY_MAX;
  return true;
}

const byName = (a: MyWord, b: MyWord) => a.term.localeCompare(b.term, "es");
const ORDER: Record<WordSort, (a: MyWord, b: MyWord) => number> = {
  mastery: (a, b) => b.repetitions - a.repetitions || byName(a, b),
  weakest: (a, b) => a.repetitions - b.repetitions || b.times_wrong - a.times_wrong || byName(a, b),
  newest: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || byName(a, b),
  az: byName,
};

/** `query` comes normalized (lowercase, no accents), so "cafe" finds "café". */
export function showWords(words: MyWord[], { query, filter, sort, now }: { query: string; filter: WordFilter; sort: WordSort; now: number }): MyWord[] {
  return words
    .filter((w) => matches(w, filter, now) && (!query || normalize(w.term).includes(query) || normalize(w.translation).includes(query)))
    .sort(ORDER[sort]);
}
