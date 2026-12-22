/**
 * What Review and Games need to know about the learner, in one small bundle (api/practice). The browser keeps a copy
 * on the device (practiceStore.ts), so both also work with no signal. Pure functions, no "@/" imports (unit tests).
 */
import type { WordStats } from "./games.ts";

export type PracticeWord = WordStats & { translation: string; lesson_slug: string | null; last_seen: string };
export type PracticeData = {
  /** Finished lessons (their phrases fill the games). */
  slugs: string[];
  words: PracticeWord[];
  sass: string | null;
};

/** Phrases per review, and per mistakes session. */
export const REVIEW_SIZE = 15;
export const MISTAKES_SIZE = 12;

/** `answered` = answered on this device but not sent yet (offline): the copy doesn't know about those answers. */
type Options = { now?: number; answered?: ReadonlySet<string> };

/** Words due for review, longest overdue first. */
export function dueWords(words: PracticeWord[], { now = Date.now(), answered = new Set() }: Options = {}): PracticeWord[] {
  return words
    .filter((w) => Date.parse(w.next_review) <= now && !answered.has(w.term))
    .sort((a, b) => Date.parse(a.next_review) - Date.parse(b.next_review))
    .slice(0, REVIEW_SIZE);
}

/** Words missed before: the lowest last score first, then the ones seen most recently. */
export function mistakeWords(words: PracticeWord[], { answered = new Set() }: Options = {}): PracticeWord[] {
  const score = (w: PracticeWord) => w.last_score ?? Infinity;
  return words
    .filter((w) => w.times_wrong > 0 && !answered.has(w.term))
    .sort((a, b) => (score(a) === score(b) ? Date.parse(b.last_seen) - Date.parse(a.last_seen) : score(a) - score(b)))
    .slice(0, MISTAKES_SIZE);
}
