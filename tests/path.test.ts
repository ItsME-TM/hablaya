import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_ITEMS, LESSONS, SCENARIOS, SCENARIO_GROUPS, SECTIONS, UNITS, poolFor, sectionOf } from "../src/data/lessons.ts";
import { buildLessonExercises, lessonMode } from "../src/lib/exercises.ts";

test("the path is long: 6 sections, 36 units, 144 lessons", () => {
  assert.equal(SECTIONS.length, 6);
  assert.equal(UNITS.length, 36);
  assert.equal(LESSONS.length, 144);
});

test("lesson slugs are unique, URL-safe and the original five still exist", () => {
  const slugs = LESSONS.map((l) => l.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9]+$/);
  for (const s of ["saludos", "presentarse", "numeros", "comida", "direcciones"]) assert.ok(slugs.includes(s), s);
});

test("every lesson has 6-10 complete phrases", () => {
  for (const l of LESSONS) {
    assert.ok(l.items.length >= 6 && l.items.length <= 10, `${l.slug} has ${l.items.length} items`);
    assert.ok(l.title && l.emoji, l.slug);
    for (const i of l.items) assert.ok(i.es.trim() && i.en.trim(), `${l.slug}: empty phrase`);
  }
});

test("no Spanish phrase appears twice on the path (progress is saved per phrase)", () => {
  const seen = new Map<string, string>();
  for (const i of ALL_ITEMS) {
    const key = i.es.toLowerCase().replace(/[¿?¡!.,;:]/g, "").trim();
    assert.ok(!seen.has(key), `"${i.es}" is in both ${seen.get(key)} and ${i.lessonSlug}`);
    seen.set(key, i.lessonSlug);
  }
});

test("every lesson sits in exactly one unit, and pools come from its own section", () => {
  const inUnits = UNITS.flatMap((u) => u.slugs);
  assert.deepEqual([...inUnits].sort(), LESSONS.map((l) => l.slug).sort());
  assert.equal(sectionOf("saludos"), 1);
  assert.equal(sectionOf("despedidas"), 6);
  assert.equal(sectionOf("not-a-lesson"), null);
  assert.ok(poolFor("despedidas").every((i) => sectionOf(i.lessonSlug) === 6));
  assert.ok(poolFor("some-ai-lesson").every((i) => sectionOf(i.lessonSlug) === 1));
});

test("lessons get harder with crowns", () => {
  assert.equal(lessonMode(0), "learn");
  assert.equal(lessonMode(1), "practice");
  assert.equal(lessonMode(2), "practice");
  assert.equal(lessonMode(3), "challenge");
  assert.equal(lessonMode(5), "challenge");

  const lesson = LESSONS.find((l) => l.slug === "comida")!;
  const pool = poolFor(lesson.slug);
  for (let r = 0; r < 40; r++) {
    const practice = buildLessonExercises(lesson.items, pool, 1);
    assert.ok(practice.every((e) => !(e.kind === "speak" && e.intro)), "practice has no introductions");

    const challenge = buildLessonExercises(lesson.items, pool, 4);
    assert.ok(challenge.every((e) => e.kind !== "choose"), "challenge has no multiple choice");
    assert.ok(challenge.every((e) => !(e.kind === "speak" && e.intro)), "challenge has no introductions");
    const asked = challenge.filter((e) => e.kind !== "match").map((e) => e.item.es);
    assert.deepEqual([...asked].sort(), lesson.items.map((i) => i.es).sort());
    assert.equal(challenge[challenge.length - 1].kind, "match");
  }
});

test("talk scenarios: unique ids, known groups, originals kept", () => {
  const ids = SCENARIOS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ["cafe", "meet", "directions"]) assert.ok(ids.includes(id), id);
  for (const s of SCENARIOS) {
    assert.ok(SCENARIO_GROUPS.includes(s.group), `${s.id}: unknown group`);
    assert.ok(s.title && s.emoji && s.prompt.length > 30, s.id);
  }
  for (const g of SCENARIO_GROUPS) assert.ok(SCENARIOS.some((s) => s.group === g), `${g} is empty`);
});
