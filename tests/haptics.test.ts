import { test } from "node:test";
import assert from "node:assert/strict";
import { HAPTICS, iosTicks, type HapticName } from "../src/lib/haptics.ts";

test("haptics: every moment has its own pattern", () => {
  const names = Object.keys(HAPTICS) as HapticName[];
  const shapes = new Set(names.map((n) => HAPTICS[n].join(",")));
  assert.equal(shapes.size, names.length, "no two moments feel the same");
  for (const n of names) {
    assert.ok(HAPTICS[n].length % 2 === 1, `${n} ends on a vibration`);
    assert.ok(HAPTICS[n].every((ms) => ms > 0 && ms <= 400), `${n} stays short`);
  }
  const total = (n: HapticName) => HAPTICS[n].reduce((a, b) => a + b, 0);
  assert.ok(total("tap") < total("correct") && total("correct") < total("complete"), "bigger moments last longer");
});

test("haptics: iOS ticks follow the pattern's rhythm", () => {
  assert.deepEqual(iosTicks([8]), [0]);
  assert.deepEqual(iosTicks([18, 70, 32]), [0, 88]);
  assert.deepEqual(iosTicks([130]), [0, 80], "a long buzz gets a second tick");
  const many = iosTicks(HAPTICS.crown);
  assert.ok(many.length <= 8);
  for (let i = 1; i < many.length; i++) assert.ok(many[i] - many[i - 1] >= 45, "ticks don't blur together");
});
