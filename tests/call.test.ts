import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CALL_DEFAULTS,
  CALL_MAX_MS,
  HELP_MAX_CHARS,
  HELP_MAX_LINES,
  averageMs,
  base64ToPcm16,
  buildCallInstructions,
  buildCallSetup,
  buildHelpPrompt,
  buildTokenRequest,
  bytesToBase64,
  cleanHelpLines,
  liveSocketUrl,
  modelPath,
  parseHelp,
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
  assert.equal(s.model, "models/gemini-3.1-flash-live-preview");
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

test("help prompt has the scene, level, history and Lola's latest line", () => {
  const { system, user } = buildHelpPrompt({
    tutorName: "Lola",
    scenePrompt: "You are a barista.",
    level: 1,
    lines: [
      { who: "lola", text: "¡Hola!" },
      { who: "you", text: "Hola, un café" },
    ],
    latest: "¿Con leche?",
  });
  assert.match(system, /You are a barista\./);
  assert.match(system, /level is 1 of 5/);
  assert.match(system, /exactly 3 replies/);
  assert.match(user, /Lola: ¡Hola!\nLearner: Hola, un café/);
  assert.match(user, /Lola's latest line: ¿Con leche\?$/);
});

test("parseHelp reads JSON, even inside prose, and keeps at most 3 replies", () => {
  const help = parseHelp(
    'Sure: {"en":"With milk?","replies":[{"es":"Sí, por favor.","en":"Yes, please."},{"es":"No, gracias.","en":"No, thanks."},{"es":"Con poca leche.","en":"With a little milk."},{"es":"x","en":"y"}]} done',
  );
  assert.deepEqual(help, {
    en: "With milk?",
    replies: [
      { es: "Sí, por favor.", en: "Yes, please." },
      { es: "No, gracias.", en: "No, thanks." },
      { es: "Con poca leche.", en: "With a little milk." },
    ],
  });
  assert.equal(parseHelp("no json here"), null);
  assert.equal(parseHelp('{"en":"","replies":[]}'), null);
  assert.deepEqual(parseHelp('{"en":"Hi","replies":[{"en":"no spanish"}]}'), { en: "Hi", replies: [] });
});

test("cleanHelpLines keeps the last lines, trims and drops empty ones", () => {
  const many = Array.from({ length: 10 }, (_, n) => ({ who: n % 2 ? "you" : "lola", text: ` line ${n} ` }));
  const lines = cleanHelpLines([...many, { who: "lola", text: "   " }]);
  assert.equal(lines.length, HELP_MAX_LINES - 1);
  assert.deepEqual(lines[0], { who: "you", text: "line 5" });
  assert.deepEqual(cleanHelpLines("nope"), []);
  assert.equal(cleanHelpLines([{ who: "hacker", text: "x".repeat(1000) }])[0].text.length, HELP_MAX_CHARS);
  assert.equal(cleanHelpLines([{ who: "hacker", text: "x" }])[0].who, "you");
});

test("calls default to a live model Google isn't retiring", () => {
  assert.equal(CALL_DEFAULTS.model, "gemini-3.1-flash-live-preview");
  assert.doesNotMatch(CALL_DEFAULTS.model, /^gemini-2\./);
});
