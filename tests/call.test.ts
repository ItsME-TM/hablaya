import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CALL_DEFAULTS,
  CALL_MAX_MS,
  averageMs,
  base64ToPcm16,
  buildCallInstructions,
  buildCallSetup,
  buildTokenRequest,
  bytesToBase64,
  liveSocketUrl,
  modelPath,
  pcm16ToFloat,
  rms,
  secondsLabel,
  toPcm16,
} from "../src/lib/callConfig.ts";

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

test("call setup asks Gemini for spoken replies in Lola's voice, with captions", () => {
  const s = buildCallSetup({ model: CALL_DEFAULTS.model, voice: CALL_DEFAULTS.voice, instructions: "hi" });
  assert.equal(s.model, "models/gemini-2.5-flash-native-audio-preview-12-2025");
  assert.deepEqual(s.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Aoede");
  assert.deepEqual(s.systemInstruction, { parts: [{ text: "hi" }] });
  assert.deepEqual(s.inputAudioTranscription, {});
  assert.deepEqual(s.outputAudioTranscription, {});
  assert.equal(modelPath("models/x"), "models/x");
});

test("token is single use, must start within a minute and outlasts the call limit", () => {
  const setup = buildCallSetup({ model: "m", voice: "v", instructions: "i" });
  const now = Date.parse("2026-12-16T00:00:00Z");
  const t = buildTokenRequest(setup, now);
  assert.equal(t.uses, 1);
  assert.equal(t.newSessionExpireTime, "2026-12-16T00:01:00.000Z");
  assert.ok(Date.parse(t.expireTime) - now > CALL_MAX_MS);
  assert.equal(t.bidiGenerateContentSetup, setup);
});

test("socket address uses the constrained endpoint with the token", () => {
  const url = liveSocketUrl("auth_tokens/abc");
  assert.match(url, /^wss:\/\/generativelanguage\.googleapis\.com\/ws\//);
  assert.match(url, /BidiGenerateContentConstrained\?access_token=auth_tokens%2Fabc$/);
});

test("microphone samples become 16 kHz PCM and survive base64", () => {
  const input = new Float32Array(480).map((_, i) => Math.sin(i / 10) * 0.5);
  const pcm = toPcm16(input, 48_000);
  assert.equal(pcm.length, 160);
  assert.equal(pcm[0], 0);
  assert.ok(Math.abs(pcm[50] / 0x7fff - Math.sin(15) * 0.5) < 0.01);
  assert.equal(toPcm16(new Float32Array([2, -2]), 16_000).join(), "32767,-32768");
  const back = base64ToPcm16(bytesToBase64(new Uint8Array(pcm.buffer)));
  assert.deepEqual(Array.from(back), Array.from(pcm));
  assert.ok(Math.abs(pcm16ToFloat(new Int16Array([-32768]))[0] + 1) < 1e-9);
});

test("loudness", () => {
  assert.equal(rms(new Float32Array()), 0);
  assert.ok(Math.abs(rms(new Float32Array([0.5, -0.5])) - 0.5) < 1e-9);
});

test("wait averages and labels", () => {
  assert.equal(averageMs([]), null);
  assert.equal(averageMs([500, 1000, 1501]), 1000);
  assert.equal(secondsLabel(800), "0.8 s");
  assert.equal(secondsLabel(1250), "1.3 s");
  assert.equal(CALL_MAX_MS, 600_000);
});
