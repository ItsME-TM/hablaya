import { test } from "node:test";
import assert from "node:assert/strict";
import { ECHO_LADDERS } from "../src/data/echo.ts";
import { QUEST_SCENES } from "../src/data/quests.ts";
import { GRID_SIZE, WORDS_PER_PUZZLE, buildCrossword, cellKey, wordCells } from "../src/lib/crossword.ts";
import { gamePool, letterKey } from "../src/lib/games.ts";

test("crossword: every puzzle fits the grid, crossings agree and no stray words appear", () => {
  const pool = gamePool([]).items;
  for (let run = 0; run < 60; run++) {
    const words = buildCrossword(pool);
    assert.ok(words.length >= 5 && words.length <= WORDS_PER_PUZZLE, `${words.length} words`);
    assert.equal(new Set(words.map((w) => w.word)).size, words.length);
    const cells = new Map<string, string>();
    for (const w of words) {
      wordCells(w).forEach((key, i) => {
        const [row, col] = key.split(",").map(Number);
        assert.ok(row >= 0 && col >= 0 && row < GRID_SIZE && col < GRID_SIZE);
        assert.ok(!cells.has(key) || cells.get(key) === letterKey(w.word[i]));
        cells.set(key, letterKey(w.word[i]));
      });
    }
    // Every run of 2+ filled squares must be one of the words.
    const starts = new Set(words.map((w) => `${w.down}:${cellKey(w.row, w.col)}:${w.word.length}`));
    for (const down of [false, true]) {
      for (let line = 0; line < GRID_SIZE; line++) {
        for (let i = 0; i < GRID_SIZE; ) {
          const at = (n: number) => (down ? cellKey(n, line) : cellKey(line, n));
          let end = i;
          while (end < GRID_SIZE && cells.has(at(end))) end++;
          if (end - i > 1) assert.ok(starts.has(`${down}:${at(i)}:${end - i}`), "a run of letters that isn't a word");
          i = end + 1;
        }
      }
    }
  }
});

test("quest scenes: unique ids, three different replies per step", () => {
  assert.equal(new Set(QUEST_SCENES.map((s) => s.id)).size, QUEST_SCENES.length);
  for (const scene of QUEST_SCENES) {
    assert.ok(scene.steps.length >= 5, scene.id);
    for (const step of scene.steps) {
      assert.equal(new Set(step.replies.map((r) => r.es)).size, 3, step.es);
      assert.ok(step.why && step.en);
    }
  }
});

test("echo: each step adds to the one before", () => {
  for (const { steps, en } of ECHO_LADDERS) {
    assert.ok(en && steps.length >= 4);
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].startsWith(`${steps[i - 1]} `));
  }
});
