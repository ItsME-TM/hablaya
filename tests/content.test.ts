import { test } from "node:test";
import assert from "node:assert/strict";
import { STORIES } from "../src/data/stories.ts";
import { GUIDES } from "../src/data/guides.ts";
import { UNITS } from "../src/data/lessons.ts";
import { QUESTS, questProgress, questsFor, wordOfTheDay } from "../src/lib/daily.ts";
import { TALK_ENABLED } from "../src/lib/features.ts";
import { BADGES } from "../src/lib/badges.ts";

test("stories: 15, unique ids, every level 1-6 covered, sorted easiest first", () => {
  assert.equal(STORIES.length, 15);
  assert.equal(new Set(STORIES.map((s) => s.id)).size, STORIES.length);
  for (let l = 1; l <= 6; l++) assert.ok(STORIES.some((s) => s.level === l), `no level ${l} story`);
  const levels = STORIES.map((s) => s.level ?? 1);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
});

test("stories: every question fits its story and can be answered", () => {
  for (const s of STORIES) {
    const after = s.questions.map((q) => q.afterLine);
    assert.equal(new Set(after).size, after.length, `${s.id}: two questions after the same line (only one would show)`);
    for (const q of s.questions) {
      assert.ok(q.afterLine >= 0 && q.afterLine < s.lines.length, `${s.id}: afterLine out of range`);
      assert.ok(q.answer >= 0 && q.answer < q.options.length, `${s.id}: answer out of range`);
      assert.equal(new Set(q.options).size, q.options.length, `${s.id}: duplicate options`);
    }
    for (const l of s.lines) assert.ok(l.es.trim() && l.en.trim() && l.speaker.trim(), `${s.id}: empty line`);
  }
});

test("guides: one per unit, each with 3 tips", () => {
  assert.equal(GUIDES.length, UNITS.length);
  for (const [i, g] of GUIDES.entries()) {
    assert.equal(g.tips.length, 3, `unit ${i + 1}`);
    for (const t of g.tips) assert.ok(t.title.trim() && t.body.length > 20, `unit ${i + 1}: empty tip`);
  }
});

test("daily quests: 3 per day, one XP quest, no two about the same thing, same all day", () => {
  for (let d = 1; d <= 28; d++) {
    const day = `2026-11-${String(d).padStart(2, "0")}`;
    const q = questsFor(day);
    assert.equal(q.length, 3);
    assert.equal(q.filter((x) => x.stat === "xp").length, 1);
    assert.equal(new Set(q.map((x) => x.stat)).size, 3);
    assert.deepEqual(questsFor(day), q);
  }
  const days = new Set(Array.from({ length: 20 }, (_, i) => questsFor(`2026-12-${String(i + 1).padStart(2, "0")}`).map((x) => x.id).join()));
  assert.ok(days.size > 5, "quests should vary from day to day");
});

test("daily quests: no Talk quest while Talk is switched off", () => {
  if (TALK_ENABLED) return;
  for (let d = 1; d <= 60; d++) {
    const day = `2026-${d <= 31 ? "10" : "11"}-${String(((d - 1) % 31) + 1).padStart(2, "0")}`;
    assert.ok(questsFor(day).every((q) => q.stat !== "talks"));
  }
});

test("quest progress is capped at the target", () => {
  const q = QUESTS.find((x) => x.id === "game2")!;
  const base = { xp: 0, minutes: 0, lessons: 0, games: 0, stories: 0, reviews: 0, talks: 0 };
  assert.deepEqual(questProgress(q, { ...base, games: 1 }), { value: 1, done: false, pct: 50 });
  assert.deepEqual(questProgress(q, { ...base, games: 5 }), { value: 2, done: true, pct: 100 });
});

test("word of the day is stable for a day and handles an empty list", () => {
  const items = ["a", "b", "c", "d", "e"];
  assert.equal(wordOfTheDay("2026-11-12", items), wordOfTheDay("2026-11-12", items));
  assert.equal(wordOfTheDay("2026-11-12", []), null);
});

test("badges: unique ids", () => {
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
});
