import { test } from "node:test";
import assert from "node:assert/strict";
import { petMood, PET_MOOD_LINE } from "../src/lib/progress.ts";
import { heroGrowth } from "../src/data/heroes.ts";
import { CREATURE_MOVES, FIDGET_MOVES, REACTION_MOVES, SLEEP_MOVE } from "../src/data/creatureMoves.ts";

test("pet mood: naps until the learner practises, celebrates once the daily goal is done", () => {
  assert.equal(petMood(0, 30), "sleepy");
  assert.equal(petMood(10, 30), "calm");
  assert.equal(petMood(30, 30), "celebrate");
  assert.equal(petMood(45, 30), "celebrate");
  assert.equal(petMood(5, 0), "calm"); // no goal set: never "celebrating" by default
  for (const mood of ["sleepy", "calm", "celebrate"] as const) assert.ok(PET_MOOD_LINE[mood].length > 0);
});

test("pet growth: starts little, grows every level, full size from level 10", () => {
  assert.equal(heroGrowth(undefined), 1); // no level known: normal size
  assert.ok(Math.abs(heroGrowth(1) - 0.82) < 1e-9);
  assert.equal(heroGrowth(10), 1);
  assert.equal(heroGrowth(50), 1);
  for (let level = 1; level < 10; level += 1) assert.ok(heroGrowth(level) < heroGrowth(level + 1), `level ${level}`);
});

test("pet moves: every creature can react, sleep and fidget", () => {
  const needed = [REACTION_MOVES.happy, REACTION_MOVES.sad, SLEEP_MOVE, ...FIDGET_MOVES];
  for (const [heroId, moves] of Object.entries(CREATURE_MOVES)) {
    const names = moves.map((move) => move.name);
    for (const name of needed) assert.ok(names.includes(name), `${heroId} has no ${name}`);
    assert.equal(new Set(names).size, names.length, `${heroId} repeats a move name`);
    assert.ok(moves.find((move) => move.name === SLEEP_MOVE)?.loop, `${heroId}: sleep must loop`);
  }
});
