import { test } from "node:test";
import assert from "node:assert/strict";
import { GEMINI_TEXT_MODELS, geminiText, isModelGone, modelsToTry, toGeminiRequest } from "../src/lib/gemini.ts";

test("toGeminiRequest moves the system text out and renames assistant turns", () => {
  const req = toGeminiRequest(
    [
      { role: "system", content: "You are Lola." },
      { role: "user", content: "(Start)" },
      { role: "assistant", content: "¡Hola!" },
      { role: "user", content: "Hola, soy Tushan." },
    ],
    { maxTokens: 500 },
  );
  assert.deepEqual(req.systemInstruction, { parts: [{ text: "You are Lola." }] });
  assert.deepEqual(
    req.contents.map((c) => [c.role, c.parts[0].text]),
    [
      ["user", "(Start)"],
      ["model", "¡Hola!"],
      ["user", "Hola, soy Tushan."],
    ],
  );
  assert.equal(req.generationConfig.maxOutputTokens, 500);
});

test("toGeminiRequest leaves out systemInstruction when there is none", () => {
  assert.equal("systemInstruction" in toGeminiRequest([{ role: "user", content: "hi" }]), false);
});

test("geminiText joins the answer parts and skips thoughts", () => {
  const data = { candidates: [{ content: { parts: [{ text: "plan", thought: true }, { text: "ES: Hola" }, { text: "\nEN: Hi" }] } }] };
  assert.equal(geminiText(data), "ES: Hola\nEN: Hi");
  assert.equal(geminiText({}), "");
  assert.equal(geminiText(null), "");
});

test("modelsToTry puts the override first, drops duplicates and skips models that answered 404", () => {
  assert.deepEqual(modelsToTry(undefined, new Set()), [...GEMINI_TEXT_MODELS]);
  assert.deepEqual(modelsToTry("gemini-x", new Set()), ["gemini-x", ...GEMINI_TEXT_MODELS]);
  assert.deepEqual(modelsToTry(GEMINI_TEXT_MODELS[1], new Set()), [GEMINI_TEXT_MODELS[1], GEMINI_TEXT_MODELS[0], GEMINI_TEXT_MODELS[2]]);
  assert.deepEqual(modelsToTry(undefined, new Set([GEMINI_TEXT_MODELS[0]])), GEMINI_TEXT_MODELS.slice(1));
  // all gone: try them all again rather than give up
  assert.deepEqual(modelsToTry(undefined, new Set(GEMINI_TEXT_MODELS)), [...GEMINI_TEXT_MODELS]);
});

test("isModelGone spots Google's 'model not available' answers only", () => {
  assert.equal(isModelGone(404, "This model models/gemini-2.5-flash-lite is no longer available to new users."), true);
  assert.equal(isModelGone(400, "models/foo is not found for API version v1beta"), true);
  assert.equal(isModelGone(400, "Invalid JSON payload"), false);
  assert.equal(isModelGone(429, "Resource exhausted"), false);
});

test("toGeminiRequest leaves the temperature at Google's default for Gemini 3 and can ask for JSON", () => {
  const msgs = [{ role: "user" as const, content: "hi" }];
  assert.equal("temperature" in toGeminiRequest(msgs, { model: "gemini-3.1-flash-lite" }).generationConfig, false);
  assert.equal(toGeminiRequest(msgs, { model: "gemini-2.5-flash-lite" }).generationConfig.temperature, 0.6);
  assert.equal(toGeminiRequest(msgs, { json: true }).generationConfig.responseMimeType, "application/json");
});
