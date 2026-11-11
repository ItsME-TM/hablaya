import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, scoreAttempt, wordHints, PASS_SCORE } from "../src/lib/score.ts";

test("normalize strips accents, punctuation and case", () => {
  assert.equal(normalize("¿Cómo estás?"), "como estas");
  assert.equal(normalize("  ¡Hola,   Ana!  "), "hola ana");
  assert.equal(normalize("Está delicioso."), "esta delicioso");
});

test("scoreAttempt: exact match is 100, ignoring accents and punctuation", () => {
  assert.equal(scoreAttempt("¿Cómo estás?", "como estas"), 100);
  assert.equal(scoreAttempt("Buenos días", "BUENOS DIAS"), 100);
});

test("scoreAttempt: empty input scores 0", () => {
  assert.equal(scoreAttempt("Hola", ""), 0);
  assert.equal(scoreAttempt("", "hola"), 0);
});

test("scoreAttempt: a one-letter slip still passes, a different phrase fails", () => {
  assert.ok(scoreAttempt("Buenas noches", "buenas noche") >= PASS_SCORE);
  assert.ok(scoreAttempt("Buenas noches", "hasta luego") < PASS_SCORE);
});

test("wordHints marks heard and missed words", () => {
  const hints = wordHints("Quiero un café, por favor", "quiero un cafe favor");
  assert.deepEqual(
    hints.map((h) => h.ok),
    [true, true, true, false, true],
  );
  assert.equal(hints[2].word, "café,");
});

test("wordHints allows one slip in words longer than 4 letters only", () => {
  assert.equal(wordHints("gracias", "grasias")[0].ok, true);
  assert.equal(wordHints("dos", "das")[0].ok, false);
});
