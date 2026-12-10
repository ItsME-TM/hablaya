import { test } from "node:test";
import assert from "node:assert/strict";
import { NOUNS, genderDeck, genderTip, nounsFromPool } from "../src/lib/gender.ts";
import { SOUND_KINDS, SOUND_SETS, soundRound } from "../src/lib/soundPairs.ts";

const noun = (w: string) => NOUNS.find((n) => n.word === w)!;

test("noun list: unique words, valid articles", () => {
  assert.equal(new Set(NOUNS.map((n) => n.word)).size, NOUNS.length);
  assert.ok(NOUNS.length >= 50);
  assert.ok(NOUNS.every((n) => n.article === "el" || n.article === "la"));
});

test("tips name the rule or the exception", () => {
  assert.match(genderTip(noun("problema")), /Greek/);
  assert.match(genderTip(noun("día")), /Exception/);
  assert.match(genderTip(noun("mano")), /Exception/);
  assert.match(genderTip(noun("agua")), /stressed a/);
  assert.match(genderTip(noun("canción")), /-ción/);
  assert.match(genderTip(noun("ciudad")), /-dad/);
  assert.match(genderTip(noun("libro")), /-o are masculine/);
  assert.match(genderTip(noun("noche")), /learn it with its article/);
  for (const n of NOUNS) assert.ok(genderTip(n).length > 10);
});

test("the learner's own el/la nouns join the deck once", () => {
  const pool = [
    { es: "la mochila", en: "the backpack" },
    { es: "el libro", en: "the book" }, // already built in
    { es: "los zapatos", en: "the shoes" }, // plural: skipped
    { es: "la mesa grande", en: "the big table" }, // not a lone noun: skipped
  ];
  assert.deepEqual(nounsFromPool(pool), [
    { article: "la", word: "mochila", en: "backpack" },
    { article: "el", word: "libro", en: "book" },
  ]);
  const deck = genderDeck(pool);
  assert.equal(deck.length, NOUNS.length + 1);
  assert.equal(deck.filter((n) => n.word === "libro").length, 1);
});

test("sound sets: 2–4 distinct words each, every kind used and explained", () => {
  for (const s of SOUND_SETS) {
    assert.ok(s.words.length >= 2 && s.words.length <= 4);
    assert.equal(new Set(s.words.map((w) => w.es)).size, s.words.length);
  }
  for (const k of Object.keys(SOUND_KINDS)) assert.ok(SOUND_SETS.some((s) => s.kind === k), k);
});

test("sound rounds: the answer is one of the options, recent sets are avoided", () => {
  for (let i = 0; i < 200; i++) {
    const recent = SOUND_SETS.slice(0, 5);
    const r = soundRound(recent);
    assert.ok(!recent.includes(r.set));
    assert.ok(r.options.includes(r.answer));
  }
});
