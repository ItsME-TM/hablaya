import assert from "node:assert/strict";
import { test } from "node:test";
import { answerXp, MAX_ANSWERS, MAX_SAME_PHRASE } from "../src/lib/answerXp.ts";
import { XP } from "../src/lib/progress.ts";

test("normal practice earns as before", () => {
  assert.equal(answerXp(true, "hola", []), XP.correct);
  assert.equal(answerXp(true, "hola", ["hola", "adiós"]), XP.correct);
  assert.equal(answerXp(false, "hola", ["hola"]), XP.tried);
});

test("repeating one phrase stops paying, other phrases still do", () => {
  const same = Array<string>(MAX_SAME_PHRASE).fill("hola");
  assert.equal(answerXp(true, "hola", same), 0);
  assert.equal(answerXp(true, "adiós", same), XP.correct);
});

test("there is a limit for the whole day", () => {
  const many = Array.from({ length: MAX_ANSWERS }, (_, i) => `frase ${i}`);
  assert.equal(answerXp(true, "nueva", many), 0);
  assert.equal(answerXp(false, "nueva", many), 0);
});
