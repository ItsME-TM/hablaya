import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, weeklyXp } from "../src/lib/progress.ts";
import { allQuestsDone, questStatsFrom, questsFor } from "../src/lib/daily.ts";
import {
  MAX_REPAIR_MISSED_DAYS,
  monthKey,
  monthXp,
  repairableStreak,
  streakGoalState,
  type StreakGoal,
} from "../src/lib/rewards.ts";
import { JUMP_MAX_QUESTIONS, buildJumpExercises, currentUnit, jumpPlan, jumpQuestionCount } from "../src/lib/jump.ts";
import { isReminderDue, localClock, reminderMessage } from "../src/lib/reminderSchedule.ts";
import { UNITS } from "../src/data/lessons.ts";

const TODAY = "2026-11-28"; // a Saturday

/** `count` days in a row ending `daysBefore` days before TODAY. */
function run(count: number, daysBefore: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(TODAY, -daysBefore - i));
}

/* ---------- Quest chest ---------- */

test("questStatsFrom: counts sessions by kind, minutes from seconds", () => {
  const stats = questStatsFrom({
    activity: { xp: 45, seconds: 610, lessons: 2 },
    sessionKinds: ["game", "game", "story", "review", "lesson"],
    talks: 1,
  });
  assert.deepEqual(stats, { xp: 45, minutes: 10, lessons: 2, games: 2, stories: 1, reviews: 1, talks: 1 });
  assert.deepEqual(questStatsFrom({ activity: null, sessionKinds: [], talks: 0 }).xp, 0);
});

test("allQuestsDone: true only when every quest of the day reaches its target", () => {
  const quests = questsFor(TODAY);
  const everything = { xp: 999, minutes: 999, lessons: 99, games: 99, stories: 99, reviews: 99, talks: 99 };
  assert.equal(allQuestsDone(quests, everything), true);
  assert.equal(allQuestsDone(quests, { ...everything, [quests[0].stat]: 0 }), false);
});

/* ---------- Streak repair ---------- */

test("repairableStreak: 1 or 2 missed days after a streak of 2+", () => {
  assert.deepEqual(repairableStreak(run(5, 2), TODAY), { lost: 5, missedDays: 1 });
  assert.deepEqual(repairableStreak(run(5, 3), TODAY), { lost: 5, missedDays: 2 });
});

test("repairableStreak: nothing to repair when the streak is alive, too old, too short or a freeze will cover it", () => {
  assert.equal(repairableStreak(run(5, 1), TODAY), null); // yesterday active: alive
  assert.equal(repairableStreak(run(5, MAX_REPAIR_MISSED_DAYS + 2), TODAY), null); // 3 missed days
  assert.equal(repairableStreak(run(1, 2), TODAY), null); // a 1-day streak
  assert.equal(repairableStreak(run(5, 2), TODAY, 1), null); // freeze in hand covers one missed day
  assert.deepEqual(repairableStreak(run(5, 3), TODAY, 1), { lost: 5, missedDays: 2 }); // but not two
  assert.equal(repairableStreak([], TODAY), null);
});

test("repairableStreak: still offered after practising today (bridges the gap)", () => {
  assert.deepEqual(repairableStreak([...run(4, 2), TODAY], TODAY, 1), { lost: 4, missedDays: 1 });
});

/* ---------- Streak goal ---------- */

test("streakGoalState: none / active / reached / failed / claimed", () => {
  const goal: StreakGoal = { days: 7, start_streak: 3, target: 10, reward: 20, claimed: false };
  assert.equal(streakGoalState(null, 5), "none");
  assert.equal(streakGoalState(goal, 6), "active");
  assert.equal(streakGoalState(goal, 10), "reached");
  assert.equal(streakGoalState(goal, 1), "failed");
  assert.equal(streakGoalState({ ...goal, claimed: true }, 12), "claimed");
});

/* ---------- Monthly challenge ---------- */

test("monthXp: only the days of that month", () => {
  const rows = [
    { day: "2026-10-31", xp: 500 },
    { day: "2026-11-01", xp: 300 },
    { day: "2026-11-28", xp: 200 },
  ];
  assert.equal(monthKey(TODAY), "2026-11");
  assert.equal(monthXp(rows, TODAY), 500);
});

/* ---------- Weekly XP chart ---------- */

test("weeklyXp: Monday-to-Sunday buckets, oldest first, this week last", () => {
  const rows = [
    { day: "2026-11-23", xp: 10 }, // Monday this week
    { day: "2026-11-28", xp: 5 }, // today
    { day: "2026-11-22", xp: 7 }, // Sunday last week
    { day: "2026-10-01", xp: 99 }, // outside the window
  ];
  const weeks = weeklyXp(rows, TODAY, 3);
  assert.deepEqual(
    weeks.map((w) => w.start),
    ["2026-11-09", "2026-11-16", "2026-11-23"],
  );
  assert.deepEqual(
    weeks.map((w) => w.xp),
    [0, 7, 15],
  );
});

/* ---------- Jump ahead ---------- */

test("jumpPlan: forward within the current section only", () => {
  assert.equal(currentUnit([]), 0);
  const plan = jumpPlan([], 2);
  assert.ok(plan);
  assert.deepEqual(plan.units, [0, 1]);
  assert.deepEqual(plan.slugs, [...UNITS[0].slugs, ...UNITS[1].slugs]);
  assert.equal(jumpPlan([], 0), null); // not forward
  const nextSection = UNITS.findIndex((u) => u.section !== UNITS[0].section);
  assert.equal(jumpPlan([], nextSection), null); // other section
  assert.equal(jumpPlan([], -1), null);
});

test("jumpPlan: starts from the first unfinished unit", () => {
  const plan = jumpPlan(UNITS[0].slugs, 3);
  assert.ok(plan);
  assert.equal(plan.from, 1);
  assert.deepEqual(plan.units, [1, 2]);
});

test("buildJumpExercises: one question per skipped lesson, at most JUMP_MAX_QUESTIONS", () => {
  const small = jumpPlan([], 1)!;
  assert.equal(buildJumpExercises(small).length, jumpQuestionCount(small.slugs));
  const sectionUnits = UNITS.filter((u) => u.section === UNITS[0].section).length;
  const big = jumpPlan([], sectionUnits - 1)!;
  const exercises = buildJumpExercises(big);
  assert.equal(exercises.length, Math.min(JUMP_MAX_QUESTIONS, big.slugs.length));
  for (const ex of exercises) assert.ok(ex.kind === "choose" || ex.kind === "tiles");
});

/* ---------- Reminders ---------- */

test("localClock: hour and day in the learner's time zone", () => {
  const now = new Date("2026-11-28T23:30:00Z");
  assert.deepEqual(localClock("UTC", now), { hour: 23, day: "2026-11-28" });
  assert.deepEqual(localClock("Asia/Colombo", now), { hour: 5, day: "2026-11-29" }); // UTC+5:30
  assert.deepEqual(localClock("Not/AZone", now), { hour: 23, day: "2026-11-28" }); // falls back to UTC
});

test("isReminderDue: right hour, once a day, not after practising", () => {
  const sub = { reminder_hour: 19, time_zone: "UTC", last_sent_day: null };
  const clock = { hour: 19, day: TODAY };
  assert.equal(isReminderDue(sub, clock, false), true);
  assert.equal(isReminderDue(sub, { ...clock, hour: 18 }, false), false);
  assert.equal(isReminderDue(sub, clock, true), false);
  assert.equal(isReminderDue({ ...sub, last_sent_day: TODAY }, clock, false), false);
});

test("isReminderDue: a skipped hour catches up later that day, but not late at night", () => {
  const sub = { reminder_hour: 19, time_zone: "UTC", last_sent_day: null };
  assert.equal(isReminderDue(sub, { hour: 21, day: TODAY }, false), true);
  assert.equal(isReminderDue(sub, { hour: 22, day: TODAY }, false), true);
  assert.equal(isReminderDue(sub, { hour: 23, day: TODAY }, false), false);
  assert.equal(isReminderDue({ ...sub, last_sent_day: TODAY }, { hour: 21, day: TODAY }, false), false);
  // a morning reminder whose hour GitHub skipped still goes out at the next run
  assert.equal(isReminderDue({ ...sub, reminder_hour: 7 }, { hour: 9, day: TODAY }, false), true);
  // a learner who chose 23:00 still gets it in that hour
  assert.equal(isReminderDue({ ...sub, reminder_hour: 23 }, { hour: 23, day: TODAY }, false), true);
});

test("reminderMessage: talks about the streak when there is one", () => {
  assert.match(reminderMessage(12, TODAY).title, /12-day streak/);
  assert.ok(reminderMessage(0, TODAY).body.length > 0);
});
