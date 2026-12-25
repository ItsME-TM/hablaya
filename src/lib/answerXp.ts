import { XP } from "./progress.ts";

/** Right answers to the same phrase that earn XP in a day. A lesson, its replays and Review stay well under it. */
export const MAX_SAME_PHRASE = 12;
/** Right answers that earn XP in a day, over all phrases. */
export const MAX_ANSWERS = 500;

/**
 * XP for one answer. The browser says what was heard, so the server can't prove an answer was really given; these
 * limits stop the same answer being sent over and over for points. `passedToday` is the phrases answered right in
 * the last 24 hours, one entry per answer. The answer still counts for Review either way.
 */
export function answerXp(passed: boolean, term: string, passedToday: string[]): number {
  if (!passed) return passedToday.length >= MAX_ANSWERS ? 0 : XP.tried;
  if (passedToday.length >= MAX_ANSWERS) return 0;
  return passedToday.filter((t) => t === term).length >= MAX_SAME_PHRASE ? 0 : XP.correct;
}
