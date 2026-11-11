import { test } from "node:test";
import assert from "node:assert/strict";
import { LESSONS } from "../src/data/lessons.ts";
import {
  GAMES,
  MIN_POOL,
  choiceRound,
  comboMultiplier,
  gameById,
  gamePool,
  memoryBonus,
  memoryDeck,
  scrambleLetters,
  scrambleTarget,
  scrambleWords,
  trueFalseRound,
} from "../src/lib/games.ts";

const RUNS = 50;
const pool = gamePool([]).items;

test("six games with unique ids", () => {
  assert.equal(GAMES.length, 6);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 6);
  assert.equal(gameById("rush")?.title, "Word Rush");
  assert.equal(gameById("nope"), null);
});

test("pool: starter phrases for new learners, own phrases once there are enough", () => {
  const fresh = gamePool([]);
  assert.equal(fresh.fromLessons, 0);
  assert.ok(fresh.items.length >= MIN_POOL);

  const many = LESSONS.slice(10, 14).map((l) => l.slug);
  const mine = gamePool(many);
  const expected = new Set(LESSONS.slice(10, 14).flatMap((l) => l.items.map((i) => i.es)));
  assert.equal(mine.fromLessons, expected.size);
  assert.ok(mine.items.every((i) => expected.has(i.es)), "only the learner's own phrases");
});

test("combo multiplier grows every 3 in a row, capped at 4x", () => {
  assert.deepEqual([0, 2, 3, 5, 6, 9, 30].map(comboMultiplier), [1, 1, 2, 2, 3, 4, 4]);
});

test("choice rounds: 4 unique options including the answer, never the same item twice in a row", () => {
  let last = undefined as (typeof pool)[number] | undefined;
  for (let r = 0; r < RUNS; r++) {
    const round = choiceRound(pool, r % 2 ? "en" : "es", last);
    const key = r % 2 ? "en" : "es";
    assert.equal(round.options.length, 4);
    assert.equal(new Set(round.options).size, 4);
    assert.ok(round.options.includes(round.item[key]));
    if (last) assert.notEqual(round.item.es, last.es);
    last = round.item;
  }
});

test("true/false rounds tell the truth about the pairing", () => {
  let trues = 0;
  for (let r = 0; r < 200; r++) {
    const t = trueFalseRound(pool);
    assert.equal(t.isTrue, t.shown === t.item.en);
    if (t.isTrue) trues++;
  }
  assert.ok(trues > 50 && trues < 150, `about half should be true (got ${trues}/200)`);
});

test("scramble: targets drop punctuation, letters are a shuffle of the target", () => {
  assert.equal(scrambleTarget("¿Cómo estás?"), "cómo estás");
  assert.equal(scrambleTarget("¡Hola!"), "hola");
  for (let r = 0; r < RUNS; r++) {
    const letters = scrambleLetters("buenos días");
    assert.deepEqual([...letters].sort(), "buenosdías".split("").sort());
    assert.notEqual(letters.join(""), "buenosdías");
  }
  const words = scrambleWords(pool, 8);
  assert.equal(words.length, 8);
  for (const w of words) assert.ok(scrambleTarget(w.es).replace(/ /g, "").length <= 14);
});

test("memory deck: 6 pairs, each Spanish card has its English partner", () => {
  for (let r = 0; r < RUNS; r++) {
    const deck = memoryDeck(pool, 6);
    assert.equal(deck.length, 12);
    for (let p = 0; p < 6; p++) {
      const cards = deck.filter((c) => c.pair === p);
      assert.deepEqual(cards.map((c) => c.lang).sort(), ["en", "es"]);
    }
    assert.equal(new Set(deck.filter((c) => c.lang === "en").map((c) => c.text)).size, 6, "no duplicate English cards");
  }
});

test("memory bonus rewards tidy, quick games and never goes negative", () => {
  assert.equal(memoryBonus(6, 6, 0), 100);
  assert.ok(memoryBonus(6, 10, 30) < memoryBonus(6, 6, 30));
  assert.equal(memoryBonus(6, 40, 300), 0);
});
