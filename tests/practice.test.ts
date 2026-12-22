import { test } from "node:test";
import assert from "node:assert/strict";
import { MISTAKES_SIZE, REVIEW_SIZE, dueWords, mistakeWords, type PracticeWord } from "../src/lib/practice.ts";
import { isTricky, showWords, type MyWord } from "../src/lib/myWords.ts";
import { accuracy, nextSteps, reportWeekStart, weakestWords, weekDays, weekTotals } from "../src/lib/weekReport.ts";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();
const word = (term: string, changes: Partial<PracticeWord> = {}): PracticeWord =>
  ({ term, translation: term, lesson_slug: null, last_seen: at(-1), next_review: at(-1), last_score: 90, times_wrong: 0, times_correct: 1, repetitions: 1, ...changes }) as PracticeWord;

test("review: due words, longest overdue first, without the ones answered offline", () => {
  const words = [word("a", { next_review: at(-1) }), word("b", { next_review: at(-9) }), word("c", { next_review: at(5) }), word("d", { next_review: at(-3) })];
  assert.deepEqual(dueWords(words, { now: NOW }).map((w) => w.term), ["b", "d", "a"]);
  assert.deepEqual(dueWords(words, { now: NOW, answered: new Set(["b"]) }).map((w) => w.term), ["d", "a"]);
  assert.equal(dueWords(Array.from({ length: 40 }, (_, i) => word(`w${i}`)), { now: NOW }).length, REVIEW_SIZE);
});

test("mistakes: lowest last score first, only words missed before", () => {
  const words = [word("a", { times_wrong: 1, last_score: 60 }), word("b"), word("c", { times_wrong: 2, last_score: 20 }), word("d", { times_wrong: 1, last_score: null })];
  assert.deepEqual(mistakeWords(words).map((w) => w.term), ["c", "a", "d"]);
  assert.equal(mistakeWords(Array.from({ length: 40 }, (_, i) => word(`w${i}`, { times_wrong: 1 }))).length, MISTAKES_SIZE);
});

const mine = (term: string, translation: string, changes: Partial<MyWord> = {}): MyWord => ({
  term, translation, repetitions: 1, times_correct: 3, times_wrong: 0, last_score: 90, next_review: at(5), created_at: at(-50), ...changes,
});
const list = [
  mine("el café", "the coffee", { repetitions: 6 }),
  mine("la leche", "the milk", { next_review: at(-1), times_wrong: 4, created_at: at(-2) }),
  mine("el árbol", "the tree", { repetitions: 0 }),
];
const terms = (options: Partial<Parameters<typeof showWords>[1]>) => showWords(list, { query: "", filter: "all", sort: "az", now: NOW, ...options }).map((w) => w.term);

test("My words: search ignores accents and works in both languages", () => {
  assert.deepEqual(terms({ query: "cafe" }), ["el café"]);
  assert.deepEqual(terms({ query: "milk" }), ["la leche"]);
  assert.deepEqual(terms({ query: "zzz" }), []);
});

test("My words: filters and sorting", () => {
  assert.deepEqual(terms({ filter: "due" }), ["la leche"]);
  assert.deepEqual(terms({ filter: "tricky" }), ["la leche"]);
  assert.deepEqual(terms({ filter: "mastered" }), ["el café"]);
  assert.deepEqual(terms({ filter: "learning" }), ["el árbol", "la leche"]);
  assert.deepEqual(terms({ sort: "mastery" }), ["el café", "la leche", "el árbol"]);
  assert.deepEqual(terms({ sort: "newest" })[0], "la leche");
  assert.equal(isTricky(mine("x", "x", { times_wrong: 0, last_score: 10 })), false);
});

test("weekly report: weeks start on Monday, frozen days don't count", () => {
  assert.equal(reportWeekStart("2026-12-22"), "2026-12-21");
  assert.equal(reportWeekStart("2026-12-21"), "2026-12-21");
  assert.equal(reportWeekStart("2026-12-27"), "2026-12-21");
  assert.equal(reportWeekStart("2027-01-01", 1), "2026-12-21");
  const day = (d: string, xp: number, frozen = false) => ({ day: d, xp, seconds: 90, lessons: 1, frozen });
  const rows = [day("2026-12-20", 5), day("2026-12-21", 10), day("2026-12-22", 0, true), day("2026-12-27", 20), day("2026-12-28", 40)];
  assert.deepEqual(weekTotals(rows, "2026-12-21"), { xp: 30, minutes: 3, lessons: 2, activeDays: 2 });
  assert.deepEqual(weekDays(rows, "2026-12-21").map((d) => d.xp), [10, 0, 0, 0, 0, 0, 20]);
});

test("weekly report: accuracy, weakest words and what's next", () => {
  const attempts = [{ target: "a", score: 10 }, { target: "a", score: 20 }, { target: "b", score: 30 }, { target: "c", score: 100 }];
  assert.equal(accuracy([]), null);
  assert.equal(accuracy(attempts), 25);
  assert.deepEqual(weakestWords(attempts), [{ term: "a", misses: 2 }, { term: "b", misses: 1 }]);
  const steps = nextSteps({ due: 3, weak: 2, accuracy: 25, kinds: new Set(), lessons: 1, activeDays: 2, isThisWeek: true });
  assert.deepEqual(steps.map((s) => s.href), ["/review", "/review/mistakes", "/stories"]);
  const quiet = nextSteps({ due: 0, weak: 0, accuracy: 100, kinds: new Set(["story", "game"]), lessons: 0, activeDays: 6, isThisWeek: false });
  assert.deepEqual(quiet.map((s) => s.href), ["/learn"]);
});
