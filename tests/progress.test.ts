import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  addMonths,
  celebrationsFor,
  mergeSnapshot,
  snapshotAfter,
  longestStreak,
  monthGrid,
  currentHearts,
  lastWeek,
  levelInfo,
  predictStreak,
  streakFrom,
  MAX_HEARTS,
  HEART_REGEN_MIN,
} from "../src/lib/progress.ts";

test("predictStreak: same day, already practised → unchanged", () => {
  assert.equal(predictStreak({ today: "2026-03-10", streak: 4, todayActive: true }, "2026-03-10"), 4);
});

test("predictStreak: same day, first practice → +1", () => {
  assert.equal(predictStreak({ today: "2026-03-10", streak: 4, todayActive: false }, "2026-03-10"), 5);
});

test("predictStreak: snapshot from yesterday", () => {
  assert.equal(predictStreak({ today: "2026-03-09", streak: 4, todayActive: true }, "2026-03-10"), 5);
  assert.equal(predictStreak({ today: "2026-03-09", streak: 4, todayActive: false }, "2026-03-10"), 1);
});

test("predictStreak: unknown when the snapshot is old or missing", () => {
  assert.equal(predictStreak({ today: "2026-03-01", streak: 4, todayActive: true }, "2026-03-10"), null);
  assert.equal(predictStreak(null, "2026-03-10"), null);
});

test("levelInfo: thresholds are 0, 50, 150, 300", () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(49).level, 1);
  assert.equal(levelInfo(50).level, 2);
  assert.equal(levelInfo(149).level, 2);
  assert.equal(levelInfo(150).level, 3);
  assert.equal(levelInfo(300).level, 4);
});

test("levelInfo: progress within the level", () => {
  const l = levelInfo(100); // level 2: 50..150
  assert.equal(l.into, 50);
  assert.equal(l.needed, 100);
  assert.equal(l.pct, 50);
});

test("addDays crosses months and years", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29"); // leap year
});

test("streakFrom counts consecutive days ending today", () => {
  assert.equal(streakFrom(["2026-03-08", "2026-03-09", "2026-03-10"], "2026-03-10"), 3);
});

test("streakFrom: an empty today doesn't break yesterday's streak", () => {
  assert.equal(streakFrom(["2026-03-08", "2026-03-09"], "2026-03-10"), 2);
});

test("streakFrom: a gap breaks the streak", () => {
  assert.equal(streakFrom(["2026-03-05", "2026-03-06", "2026-03-09", "2026-03-10"], "2026-03-10"), 2);
  assert.equal(streakFrom(["2026-03-07"], "2026-03-10"), 0);
});

test("lastWeek returns 7 days ending today with states", () => {
  const week = lastWeek(
    [
      { day: "2026-03-10", frozen: false },
      { day: "2026-03-09", frozen: true },
    ],
    "2026-03-10",
  );
  assert.equal(week.length, 7);
  assert.equal(week[6].day, "2026-03-10");
  assert.equal(week[6].isToday, true);
  assert.equal(week[6].state, "active");
  assert.equal(week[5].state, "frozen");
  assert.equal(week[0].state, "none");
  assert.equal(week[6].label, "T"); // 2026-03-10 is a Tuesday
});

test("currentHearts refills one heart per interval, capped at max", () => {
  const start = Date.parse("2026-03-10T10:00:00Z");
  const step = HEART_REGEN_MIN * 60_000;
  assert.equal(currentHearts(2, new Date(start).toISOString(), start + step - 1).hearts, 2);
  assert.equal(currentHearts(2, new Date(start).toISOString(), start + step).hearts, 3);
  assert.equal(currentHearts(2, new Date(start).toISOString(), start + 2.5 * step).hearts, 4);
  assert.equal(currentHearts(0, new Date(start).toISOString(), start + 100 * step).hearts, MAX_HEARTS);
});

test("currentHearts reports when the next heart arrives", () => {
  const start = Date.parse("2026-03-10T10:00:00Z");
  const step = HEART_REGEN_MIN * 60_000;
  assert.equal(currentHearts(3, new Date(start).toISOString(), start + 10_000).nextAt, start + step);
  assert.equal(currentHearts(MAX_HEARTS, new Date(start).toISOString(), start).nextAt, null);
});

test("longestStreak finds the longest run of days, ignoring order and repeats", () => {
  assert.equal(longestStreak([]), 0);
  assert.equal(longestStreak(["2026-11-03", "2026-11-01", "2026-11-02", "2026-11-02", "2026-11-10"]), 3);
  assert.equal(longestStreak(["2026-12-31", "2027-01-01"]), 2, "across a year");
});

test("addMonths and monthGrid build calendar months", () => {
  assert.equal(addMonths("2026-11", 1), "2026-12");
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2026-01", -1), "2025-12");
  const nov = monthGrid("2026-11"); // 1 Nov 2026 is a Sunday
  assert.equal(nov[0], "2026-11-01");
  assert.equal(nov.length, 30);
  const feb = monthGrid("2028-02"); // leap year, starts on a Tuesday
  assert.deepEqual(feb.slice(0, 3), [null, null, "2028-02-01"]);
  assert.equal(feb.filter(Boolean).length, 29);
});

const finishOn = (over: Partial<Parameters<typeof celebrationsFor>[1]> = {}) => ({
  day: "2026-11-17",
  streak: 4,
  totalXp: 145,
  todayXp: 25,
  goal: 30,
  badges: [] as string[],
  crowns: 2,
  prevCrowns: 1,
  ...over,
});

test("celebrations: first practice of the day celebrates the streak, the second one doesn't", () => {
  const morning = { today: "2026-11-17", streak: 3, todayActive: false, xp: 140, todayXp: 0, goal: 30 };
  assert.deepEqual(celebrationsFor(morning, finishOn()), [{ kind: "streak", streak: 4, milestone: false }]);
  const later = snapshotAfter(morning, finishOn());
  assert.equal(later.todayActive, true);
  assert.deepEqual(celebrationsFor(later, finishOn({ totalXp: 148, todayXp: 28 })), []);
  // Yesterday's snapshot: today is a new day.
  const yesterday = { today: "2026-11-16", streak: 3, todayActive: true, xp: 140, todayXp: 40, goal: 30 };
  assert.equal(celebrationsFor(yesterday, finishOn())[0].kind, "streak");
  assert.deepEqual(celebrationsFor(null, finishOn({ streak: 7 }))[0], { kind: "streak", streak: 7, milestone: true });
});

test("celebrations: goal, level, badges and mastered lessons, in order", () => {
  const before = { today: "2026-11-17", streak: 4, todayActive: true, xp: 140, todayXp: 20, goal: 30 };
  const all = celebrationsFor(before, finishOn({ todayXp: 35, totalXp: 155, badges: ["perfect"], crowns: 5, prevCrowns: 4 }));
  assert.deepEqual(
    all.map((c) => c.kind),
    ["goal", "level", "badge", "mastered"],
  );
  assert.deepEqual(all[1], { kind: "level", level: 3 }); // 150 XP starts level 3
  // Goal already reached before: no repeat. Unknown XP (old snapshot): no goal / level guesses.
  assert.deepEqual(celebrationsFor({ ...before, todayXp: 30 }, finishOn({ todayXp: 40 })), []);
  assert.deepEqual(celebrationsFor({ today: "2026-11-17", streak: 4, todayActive: true }, finishOn({ todayXp: 40, totalXp: 999 })), []);
});

test("mergeSnapshot never moves backwards on the same day", () => {
  const now = { today: "2026-11-17", streak: 4, todayActive: true, xp: 200, todayXp: 40, goal: 30 };
  const stale = { today: "2026-11-17", streak: 3, todayActive: false, xp: 150, todayXp: 0, goal: 30 };
  assert.deepEqual(mergeSnapshot(now, stale), now);
  assert.deepEqual(mergeSnapshot(now, { ...stale, today: "2026-11-16" }), now, "older day ignored");
  const tomorrow = { today: "2026-11-18", streak: 4, todayActive: false, xp: 200, todayXp: 0, goal: 30 };
  assert.deepEqual(mergeSnapshot(now, tomorrow), tomorrow);
});

test("countLabel: small chips cap at 99+", async () => {
  const { countLabel } = await import("../src/lib/progress.ts");
  assert.equal(countLabel(0), "0");
  assert.equal(countLabel(99), "99");
  assert.equal(countLabel(100), "99+");
  assert.equal(countLabel(9999999), "99+");
});
