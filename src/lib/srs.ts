/**
 * SM-2 style spaced repetition. A score of 0–100 maps to a quality of 0–5.
 * Missed words come back tomorrow; known words wait longer each time.
 *
 * The live update runs in the database (record_word_attempt() in supabase/migrations/0003_atomic.sql)
 * so concurrent saves can't overwrite each other. This file is the reference version of the same rule,
 * covered by tests/srs.test.ts: change both together.
 */
export type SrsState = { ease: number; interval_days: number; repetitions: number };

export function nextReview(state: SrsState, score: number, now = new Date()) {
  const quality = Math.round((score / 100) * 5);
  let { ease, interval_days, repetitions } = state;

  if (quality < 3) {
    repetitions = 0;
    interval_days = 0; // see it again this session / later today
  } else {
    repetitions += 1;
    interval_days = repetitions === 1 ? 1 : repetitions === 2 ? 3 : Math.round(interval_days * ease);
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

  const due = new Date(now);
  if (interval_days === 0) due.setMinutes(due.getMinutes() + 10);
  else due.setDate(due.getDate() + interval_days);

  return { ease, interval_days, repetitions, next_review: due.toISOString() };
}
