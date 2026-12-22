import { test } from "node:test";
import assert from "node:assert/strict";
import { LESSONS } from "../src/data/lessons.ts";
import {
  lessonPhraseCount,
  GAMES,
  GAME_MISS_SCORE,
  MAX_GAME_ANSWERS,
  MAX_POOL,
  MIN_POOL,
  summarizeGameAnswers,
  choiceRound,
  comboMultiplier,
  createDeck,
  gameById,
  gamePool,
  phraseWeight,
  weightedShuffle,
  type WordStats,
  memoryBonus,
  memoryDeck,
  scrambleLetters,
  scrambleTarget,
  scrambleWords,
  trueFalseRound,
  GAME_SKILLS,
  PINATA_KEYS,
  builderPhrases,
  builderTiles,
  gameOfTheDay,
  gapRound,
  hasGap,
  letterKey,
  pairBoard,
  pinataMask,
  pinataSolved,
  pinataWords,
  rainFallMs,
  rainRound,
} from "../src/lib/games.ts";

const RUNS = 50;
const pool = gamePool([]).items;

test("eighteen games with unique ids", () => {
  assert.equal(GAMES.length, 18);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 18);
  assert.equal(gameById("rush")?.title, "Word Rush");
  assert.equal(gameById("nope"), null);
});

test("pool: new learners get the first (simplest) lessons on the path, own phrases once there are enough", () => {
  const fresh = gamePool([]);
  assert.equal(fresh.fromLessons, 0);
  assert.ok(fresh.items.length >= MIN_POOL);
  const firstLessons = new Set(LESSONS.slice(0, 6).flatMap((l) => l.items.map((i) => i.es)));
  assert.ok(fresh.items.every((i) => firstLessons.has(i.es)), "only phrases from the start of the path");

  // One lesson done: its phrases plus the next lessons, never skipping ahead past what's needed.
  const one = gamePool([LESSONS[0].slug]);
  assert.equal(one.fromLessons, new Set(LESSONS[0].items.map((i) => i.es)).size);
  assert.ok(LESSONS[0].items.every((i) => one.items.some((p) => p.es === i.es)));

  const many = LESSONS.slice(10, 14).map((l) => l.slug);
  const mine = gamePool(many);
  const expected = new Set(LESSONS.slice(10, 14).flatMap((l) => l.items.map((i) => i.es)));
  assert.equal(mine.fromLessons, expected.size);
  assert.ok(mine.items.every((i) => expected.has(i.es)), "only the learner's own phrases");
});

const NOW = Date.parse("2026-11-14T12:00:00Z");
const stats = (over: Partial<WordStats> = {}): WordStats => ({
  term: "x",
  times_correct: 3,
  times_wrong: 0,
  interval_days: 5,
  last_score: 100,
  next_review: "2026-12-01T00:00:00Z",
  ...over,
});

test("phraseWeight: due and often-missed phrases come up more, solid ones less", () => {
  const normal = phraseWeight(stats(), NOW);
  assert.equal(normal, 1);
  assert.equal(phraseWeight(undefined, NOW), 1);
  assert.ok(phraseWeight(stats({ next_review: "2026-11-01T00:00:00Z" }), NOW) > normal, "due");
  assert.ok(phraseWeight(stats({ times_wrong: 5, times_correct: 1, last_score: 40 }), NOW) >= 3, "weak");
  assert.ok(phraseWeight(stats({ interval_days: 30 }), NOW) < normal, "known for weeks");
  assert.ok(phraseWeight(stats(), NOW, true) > normal, "newest lesson");
});

test("pool: weak phrases get heavier weights and the pool is capped", () => {
  const slugs = LESSONS.slice(0, 20).map((l) => l.slug);
  const weak = LESSONS[0].items[0].es;
  const { items, fromLessons } = gamePool(slugs, [stats({ term: weak, times_wrong: 4, times_correct: 0, last_score: 20 })], NOW);
  assert.ok(fromLessons > MAX_POOL);
  assert.equal(items.length, MAX_POOL);
  const heavy = gamePool(slugs.slice(0, 4), [stats({ term: weak, times_wrong: 4, times_correct: 0, last_score: 20 })], NOW);
  assert.ok((heavy.items.find((i) => i.es === weak)?.w ?? 0) > 2);
});

test("weightedShuffle: heavy phrases tend to come first, recently played ones last", () => {
  const items = [{ es: "a", en: "A", w: 5 }, { es: "b", en: "B", w: 1 }, { es: "c", en: "C", w: 1 }];
  let heavyFirst = 0;
  let recentLast = 0;
  for (let r = 0; r < 300; r++) {
    if (weightedShuffle(items)[0].es === "a") heavyFirst++;
    if (weightedShuffle(items.map((i) => ({ ...i, w: 1 })), new Set(["b"])).at(-1)?.es === "b") recentLast++;
  }
  assert.ok(heavyFirst > 180, `heavy first ${heavyFirst}/300`);
  assert.ok(recentLast > 150, `recent last ${recentLast}/300`);
});

test("deck: no repeats until every phrase has come up, never the same phrase twice in a row", () => {
  const seen: string[] = [];
  const deck = createDeck(pool, new Set(), (i) => seen.push(i.es));
  const first = Array.from({ length: pool.length }, () => deck.next().es);
  assert.equal(new Set(first).size, pool.length);
  let last = first.at(-1);
  for (let r = 0; r < pool.length * 3; r++) {
    const es = deck.next().es;
    assert.notEqual(es, last);
    last = es;
  }
  assert.equal(seen.length, pool.length * 4);
});

test("game answers: a miss wins, clean right answers score by game type, help-only answers are dropped", () => {
  const answers = [
    { es: "hola", ok: true },
    { es: "hola", ok: false }, // missed once in the same game
    { es: "adiós", ok: true },
    { es: "gracias", ok: true, helped: true },
    { es: "por favor", ok: true, helped: true },
    { es: "por favor", ok: true },
  ];
  assert.deepEqual(summarizeGameAnswers("rush", answers), [
    { es: "hola", score: GAME_MISS_SCORE },
    { es: "adiós", score: 80 },
    { es: "por favor", score: 80 },
  ]);
  assert.equal(summarizeGameAnswers("speak", [{ es: "hola", ok: true }])[0].score, 100, "recall games score higher");
  assert.deepEqual(summarizeGameAnswers("memory", answers), [], "Memory Match doesn't update word memory");
  assert.ok(GAME_MISS_SCORE < 75, "a miss is below a pass");
});

test("game answers are capped per game", () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ es: `p${i}`, ok: false }));
  assert.equal(summarizeGameAnswers("truefalse", many).length, MAX_GAME_ANSWERS);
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

test("lessonPhraseCount matches gamePool's fromLessons without word stats", () => {
  for (const count of [0, 1, 3, 12]) {
    const slugs = LESSONS.slice(0, count).map((l) => l.slug);
    assert.equal(lessonPhraseCount(slugs), gamePool(slugs, []).fromLessons);
  }
});

test("game of the day: a real game, the same all day, and it changes over a month", () => {
  assert.equal(gameOfTheDay("2026-12-06"), gameOfTheDay("2026-12-06"));
  const picks = new Set(Array.from({ length: 30 }, (_, i) => gameOfTheDay(`2026-12-${String(i + 1).padStart(2, "0")}`).id));
  assert.ok(picks.size >= 5, "should vary from day to day");
  assert.ok(GAME_SKILLS.length >= 5 && GAME_SKILLS.every((s) => GAMES.some((g) => g.skill === s)));
});

test("word rain: speeds up each wave down to a floor; the answer is always one of 3 options", () => {
  assert.ok(rainFallMs(1) < rainFallMs(0));
  assert.equal(rainFallMs(1000), rainFallMs(2000));
  for (let r = 0; r < RUNS; r++) {
    const round = rainRound(pool);
    assert.equal(round.options.length, 3);
    assert.ok(round.options.includes(round.item.es));
    assert.equal(new Set(round.options).size, 3);
  }
});

test("piñata: accents fold to the plain key, ñ stays its own key, mask and solved", () => {
  assert.equal(letterKey("á"), "a");
  assert.equal(letterKey("Ü"), "u");
  assert.equal(letterKey("ñ"), "ñ");
  assert.ok(PINATA_KEYS.includes("ñ"));
  assert.deepEqual(pinataMask("año", new Set(["a"])), ["a", "_", "_"]);
  assert.deepEqual(pinataMask("mi café", new Set(["e"])), ["_", "_", " ", "_", "_", "_", "é"]);
  assert.equal(pinataSolved("sí", new Set(["s", "i"])), true);
  assert.equal(pinataSolved("sí", new Set(["s"])), false);
  for (const w of pinataWords(pool, 5)) {
    assert.ok(scrambleTarget(w.es).replace(/ /g, "").length <= 12);
  }
});

test("fill the gap: the gap text plus the answer rebuilds the phrase; the answer is an option", () => {
  const phrases = pool.filter(hasGap);
  assert.ok(phrases.length > 0);
  for (const item of phrases.slice(0, RUNS)) {
    const round = gapRound(pool, item);
    assert.ok(round.options.includes(round.answer));
    assert.equal(new Set(round.options).size, round.options.length);
    assert.equal((round.before + round.answer + round.after).toLowerCase(), item.es.toLowerCase());
  }
});

test("sentence builder: tiles hold every word plus one extra, never already in order", () => {
  const phrases = builderPhrases(pool, 8);
  assert.equal(phrases.length, 8);
  for (const p of phrases) {
    const target = scrambleTarget(p.es);
    const tiles = builderTiles(target, pool);
    const words = target.split(" ");
    assert.equal(tiles.length, words.length + 1);
    for (const w of words) assert.ok(tiles.includes(w));
    assert.notEqual(tiles.slice(0, words.length).join(" "), target);
  }
});

test("pair pop: 5 phrases, no repeated Spanish or English, both columns hold the same phrases", () => {
  for (let r = 0; r < RUNS; r++) {
    const { left, right } = pairBoard(pool);
    assert.equal(left.length, 5);
    assert.equal(new Set(left.map((i) => i.en)).size, 5);
    assert.equal(new Set(left.map((i) => i.es)).size, 5);
    assert.deepEqual([...left].map((i) => i.es).sort(), [...right].map((i) => i.es).sort());
  }
});
