import { test } from "node:test";
import assert from "node:assert/strict";
import { geminiText, toGeminiRequest } from "../src/lib/gemini.ts";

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
