import { LESSONS, lessonPool, sectionOf } from "../src/data/lessons.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLOSED_BOOK_COUNT,
  buildLessonExercises,
  buildPlacementExercises,
  buildReviewExercises,
  phraseWords,
  type DrillItem,
  type Exercise,
} from "../src/lib/exercises.ts";

const items: DrillItem[] = [
  { es: "Hola", en: "Hello" },
  { es: "Buenos días", en: "Good morning" },
  { es: "¿Cómo estás?", en: "How are you?" },
  { es: "Mucho gusto", en: "Nice to meet you" },
  { es: "Hasta luego", en: "See you later" },
];
const pool: DrillItem[] = [...items, { es: "La cuenta, por favor", en: "The bill, please" }, { es: "Tengo hambre", en: "I'm hungry" }];

// Random builders: repeat to cover many shuffles.
const RUNS = 50;

test("phraseWords drops Spanish punctuation", () => {
  assert.deepEqual(phraseWords("¿Cómo estás?"), ["Cómo", "estás"]);
  assert.deepEqual(phraseWords("La cuenta, por favor"), ["La", "cuenta", "por", "favor"]);
});

test("lesson: starts by introducing a phrase, introduces every item, ends with match", () => {
  for (let r = 0; r < RUNS; r++) {
    const ex = buildLessonExercises(items, pool);
    assert.equal(ex[0].kind, "speak");
    assert.equal(ex[0].kind === "speak" && ex[0].intro, true);
    const intros = ex.filter((e) => e.kind === "speak" && e.intro).map((e) => (e.kind === "speak" ? e.item.es : ""));
    assert.deepEqual(intros, items.map((i) => i.es));
    assert.equal(ex[ex.length - 1].kind, "match");
  }
});

test("lesson (first time): a closed-book recall round before the match, with nothing to pick from", () => {
  for (let r = 0; r < RUNS; r++) {
    const ex = buildLessonExercises(items, pool);
    const closedBook = ex.slice(-1 - CLOSED_BOOK_COUNT, -1);
    assert.equal(closedBook.length, CLOSED_BOOK_COUNT);
    for (const e of closedBook) {
      assert.ok(e.kind === "listen" || (e.kind === "speak" && !e.intro), e.kind);
    }
  }
});

test("lesson: exercise ids are unique", () => {
  const ex = buildLessonExercises(items, pool);
  assert.equal(new Set(ex.map((e) => e.id)).size, ex.length);
});

test("choose: 4 unique options including the answer", () => {
  for (let r = 0; r < RUNS; r++) {
    const choose = [...buildReviewExercises(items, pool), ...buildLessonExercises(items, pool)].filter(
      (e): e is Extract<Exercise, { kind: "choose" }> => e.kind === "choose",
    );
    for (const c of choose) {
      assert.equal(c.options.length, 4);
      assert.equal(new Set(c.options).size, 4);
      assert.ok(c.options.includes(c.item.es));
    }
  }
});

test("choose: duplicate phrases in the pool don't create duplicate options", () => {
  const dupPool = [...pool, ...pool, ...pool];
  for (let r = 0; r < RUNS; r++) {
    for (const e of buildReviewExercises(items, dupPool)) {
      if (e.kind === "choose") assert.equal(new Set(e.options).size, e.options.length);
    }
  }
});

test("tiles: contain every word of the answer plus distractors", () => {
  for (let r = 0; r < RUNS; r++) {
    for (const e of buildReviewExercises(items, pool)) {
      if (e.kind !== "tiles") continue;
      const words = phraseWords(e.item.es);
      for (const w of words) assert.ok(e.tiles.includes(w), `missing tile ${w}`);
      assert.ok(e.tiles.length > words.length);
    }
  }
});

test("tiles are only built for phrases of 2+ words", () => {
  for (let r = 0; r < RUNS; r++) {
    for (const e of buildReviewExercises(items, pool)) {
      if (e.kind === "tiles") assert.ok(phraseWords(e.item.es).length >= 2);
    }
  }
});

test("review: one exercise per item plus a match round when 4+ items", () => {
  const ex = buildReviewExercises(items, pool);
  assert.equal(ex.length, items.length + 1);
  assert.equal(ex[ex.length - 1].kind, "match");
  assert.equal(buildReviewExercises(items.slice(0, 3), pool).length, 3);
});

test("placement: two questions per lesson, tagged with the lesson slug", () => {
  const lessons = [
    { slug: "a", items: items.slice(0, 3) },
    { slug: "b", items: items.slice(2) },
  ];
  const ex = buildPlacementExercises(lessons, pool);
  assert.equal(ex.length, 4);
  for (const e of ex) {
    assert.ok(e.kind === "choose" || e.kind === "tiles");
    if (e.kind === "choose" || e.kind === "tiles") assert.ok(e.item.lessonSlug === "a" || e.item.lessonSlug === "b");
  }
});

test("lesson pool: enough phrases of the same level, none from the lesson itself, no notes sent", () => {
  for (const lesson of LESSONS) {
    const pool = lessonPool(lesson.slug);
    assert.ok(pool.length >= 30 && pool.length <= 60, `${lesson.slug}: ${pool.length}`);
    assert.ok(pool.every((i) => i.lessonSlug !== lesson.slug && sectionOf(i.lessonSlug) === sectionOf(lesson.slug)), lesson.slug);
    assert.deepEqual(Object.keys(pool[0]).sort(), ["en", "es", "lessonSlug"]);
  }
  assert.ok(lessonPool("an-ai-lesson").length > 0, "AI lessons use the first section");
});
