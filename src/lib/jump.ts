/**
 * "Jump here": skip ahead on the path by passing a test on the units in between.
 * Pure: used by the Learn page (where to show the button), the test page and api/progress (to check it).
 */
import { LESSONS, UNITS, poolFor } from "../data/lessons.ts";
import { buildPlacementExercises, type Exercise } from "./exercises.ts";

/** Lives in a jump test: it fails on the last one lost. */
export const JUMP_LIVES = 3;
/** Most misses a passed test can have (checked by the server). */
export const JUMP_MAX_MISSES = JUMP_LIVES - 1;
/** Questions in a test at most (one per skipped lesson, evenly spread when there are more lessons). */
export const JUMP_MAX_QUESTIONS = 15;

export type JumpPlan = {
  /** Index (0-based) of the unit the learner is in now. */
  from: number;
  /** Index of the unit they'd land on. */
  to: number;
  /** Indexes of the units the test covers (and marks done when passed): from … to - 1. */
  units: number[];
  /** Lessons in those units. */
  slugs: string[];
};

/** The unit the learner is in: the first one with an unfinished lesson (null when the path is done). */
export function currentUnit(doneSlugs: Iterable<string>): number | null {
  const done = new Set(doneSlugs);
  const index = UNITS.findIndex((u) => u.slugs.some((s) => !done.has(s)));
  return index < 0 ? null : index;
}

/** The jump to unit `to` (0-based), or null when it isn't allowed: only forward, within the current section. */
export function jumpPlan(doneSlugs: Iterable<string>, to: number): JumpPlan | null {
  const from = currentUnit(doneSlugs);
  if (from === null || !Number.isInteger(to) || to <= from || to >= UNITS.length) return null;
  if (UNITS[to].section !== UNITS[from].section) return null;
  const units = Array.from({ length: to - from }, (_, i) => from + i);
  return { from, to, units, slugs: units.flatMap((u) => UNITS[u].slugs) };
}

/** How many questions a test over these lessons has (the server needs at least this many answers). */
export function jumpQuestionCount(slugs: string[]): number {
  return Math.min(JUMP_MAX_QUESTIONS, slugs.length);
}

/** One question per skipped lesson (recognition: choose or tiles), evenly thinned to JUMP_MAX_QUESTIONS. */
export function buildJumpExercises(plan: JumpPlan): Exercise[] {
  const groups = plan.slugs
    .map((slug) => LESSONS.find((l) => l.slug === slug))
    .filter((l): l is NonNullable<typeof l> => !!l)
    .map((l) => ({ slug: l.slug, items: l.items.map((i) => ({ ...i, lessonSlug: l.slug })), pool: poolFor(l.slug) }));
  const all = buildPlacementExercises(groups, [], 1);
  const count = jumpQuestionCount(plan.slugs);
  if (all.length <= count) return all;
  const step = all.length / count;
  return Array.from({ length: count }, (_, i) => all[Math.floor(i * step)]);
}
