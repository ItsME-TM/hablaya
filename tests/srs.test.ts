// Reference rules for record_word_attempt() in supabase/migrations/0003_atomic.sql.
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextReview } from "../src/lib/srs.ts";

const fresh = { ease: 2.5, interval_days: 0, repetitions: 0 };
const now = new Date("2026-01-10T12:00:00Z");

test("a miss resets repetitions and comes back in 10 minutes", () => {
  const r = nextReview({ ease: 2.5, interval_days: 6, repetitions: 3 }, 30, now);
  assert.equal(r.repetitions, 0);
  assert.equal(r.interval_days, 0);
  assert.equal(new Date(r.next_review).getTime() - now.getTime(), 10 * 60_000);
});

test("passes go 1 day, then 3 days, then interval × ease", () => {
  const a = nextReview(fresh, 100, now);
  assert.equal(a.interval_days, 1);
  const b = nextReview(a, 100, now);
  assert.equal(b.interval_days, 3);
  const c = nextReview(b, 100, now);
  assert.equal(c.interval_days, Math.round(3 * b.ease));
  assert.equal(c.repetitions, 3);
});

test("a perfect answer raises ease; a weak pass lowers it", () => {
  assert.ok(nextReview(fresh, 100, now).ease > 2.5);
  assert.ok(nextReview(fresh, 60, now).ease < 2.5);
});

test("ease never drops below 1.3", () => {
  let s = { ease: 1.35, interval_days: 0, repetitions: 0 };
  for (let i = 0; i < 5; i++) s = nextReview(s, 0, now);
  assert.equal(s.ease, 1.3);
});

test("next_review is interval days ahead", () => {
  const r = nextReview(fresh, 100, now);
  assert.equal(new Date(r.next_review).toISOString(), "2026-01-11T12:00:00.000Z");
});
