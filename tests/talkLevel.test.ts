import { test } from "node:test";
import assert from "node:assert/strict";
import { adjustLevel, baseTalkLevel, levelRules, recentPerformance } from "../src/lib/talkLevel.ts";

test("new learners start at level 1", () => {
  assert.equal(baseTalkLevel(0, 0), 1);
  assert.equal(baseTalkLevel(19, 3), 1);
});

test("base level grows with words learned and caps at 5", () => {
  assert.equal(baseTalkLevel(60, 0), 2);
  assert.equal(baseTalkLevel(200, 0), 3);
  assert.equal(baseTalkLevel(400, 0), 4);
  assert.equal(baseTalkLevel(650, 0), 5);
  assert.equal(baseTalkLevel(900, 50), 5);
});

test("lots of conversations add a level once some words are known", () => {
  assert.equal(baseTalkLevel(10, 10), 2);
  assert.equal(baseTalkLevel(5, 10), 1);
});

test("recentPerformance counts corrected and clean answers in the last 3", () => {
  const turns = [
    { role: "assistant" as const, content: "¡Hola! ¿Café o té?" },
    { role: "user" as const, content: "cafe" },
    { role: "assistant" as const, content: "¡Bien!", correction: "café, with an accent" },
    { role: "user" as const, content: "quiero un café con leche" },
    { role: "assistant" as const, content: "¿Algo más?" },
    { role: "user" as const, content: "sí quiero un pan dulce" },
    { role: "assistant" as const, content: "¡Claro!" },
    { role: "user" as const, content: "gracias" }, // not answered yet: ignored
  ];
  assert.deepEqual(recentPerformance(turns), { mistakes: 1, clean: 2 });
});

test("adjustLevel steps down when struggling and up after clean answers", () => {
  assert.equal(adjustLevel(3, { mistakes: 2, clean: 0 }), 2);
  assert.equal(adjustLevel(1, { mistakes: 3, clean: 0 }), 1);
  assert.equal(adjustLevel(2, { mistakes: 0, clean: 3 }), 3);
  assert.equal(adjustLevel(5, { mistakes: 0, clean: 3 }), 5);
  assert.equal(adjustLevel(2, { mistakes: 1, clean: 2 }), 2);
});

test("every level has rules", () => {
  for (const l of [1, 2, 3, 4, 5] as const) assert.ok(levelRules(l).length > 20);
});
