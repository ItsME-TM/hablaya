import { test } from "node:test";
import assert from "node:assert/strict";
import { CALL_DEFAULTS, CALL_MAX_MS, averageMs, buildCallInstructions, buildCallSession, secondsLabel } from "../src/lib/callConfig.ts";

const scene = { title: "Café", prompt: "You are a waiter in a café.", opener: { es: "¡Hola! ¿Qué te pongo?" } };

test("call instructions keep the scene, opener, level and weak words", () => {
  const text = buildCallInstructions({ persona: "You are Lola.", tutorName: "Lola", scene, level: 2, mild: false, weakList: "cuenta, mesa" });
  assert.match(text, /^You are Lola\./);
  assert.match(text, /LIVE VOICE CALL/);
  assert.match(text, /You are a waiter in a café\./);
  assert.match(text, /Start the call by saying exactly: "¡Hola! ¿Qué te pongo\?"/);
  assert.match(text, /cuenta, mesa/);
  assert.match(text, /level is 2 of 5/);
  assert.doesNotMatch(text, /MILD/);
  assert.doesNotMatch(text, /MISSION/);
});

test("call instructions add mild mode and mission goals when given", () => {
  const text = buildCallInstructions({
    persona: "P",
    tutorName: "Lola",
    scene,
    level: 1,
    mild: true,
    weakList: "x",
    mission: [{ en: "Order a coffee" }, { en: "Ask for the bill" }],
  });
  assert.match(text, /MILD mode/);
  assert.match(text, /1\. Order a coffee\n2\. Ask for the bill/);
});

test("call session asks for realtime audio with semantic turn detection", () => {
  const s = buildCallSession({ model: CALL_DEFAULTS.model, voice: CALL_DEFAULTS.voice, instructions: "hi" });
  assert.equal(s.type, "realtime");
  assert.equal(s.model, "gpt-realtime-2.1-mini");
  assert.equal(s.instructions, "hi");
  assert.equal(s.audio.output.voice, "marin");
  assert.equal(s.audio.input.turn_detection.type, "semantic_vad");
  assert.equal(s.audio.input.turn_detection.interrupt_response, true);
  assert.equal(s.audio.input.turn_detection.create_response, true);
});

test("wait averages and labels", () => {
  assert.equal(averageMs([]), null);
  assert.equal(averageMs([500, 1000, 1501]), 1000);
  assert.equal(secondsLabel(800), "0.8 s");
  assert.equal(secondsLabel(1250), "1.3 s");
  assert.equal(CALL_MAX_MS, 600_000);
});
