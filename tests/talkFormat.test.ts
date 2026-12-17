import { test } from "node:test";
import assert from "node:assert/strict";
import { finalizeReply, looksLikeJson, parseTagged, takeSentences } from "../src/lib/talkFormat.ts";

test("parseTagged reads a complete reply", () => {
  const p = parseTagged("ES: ¡Hola! ¿Qué quieres tomar?\nEN: Hi! What would you like to drink?\nFIX: none");
  assert.equal(p.es, "¡Hola! ¿Qué quieres tomar?");
  assert.equal(p.en, "Hi! What would you like to drink?");
  assert.equal(p.fix, null);
  assert.equal(p.esDone, true);
});

test("parseTagged reads a partial reply while streaming", () => {
  const p = parseTagged("ES: ¡Hola! ¿Qué qui");
  assert.equal(p.es, "¡Hola! ¿Qué qui");
  assert.equal(p.esDone, false);
  assert.equal(p.en, "");
});

test("parseTagged keeps a real correction and ignores markdown bold", () => {
  const p = parseTagged("**ES:** Muy bien.\n**EN:** Very good.\n**FIX:** It's 'un café', not 'una café'. You'll get it!");
  assert.equal(p.es, "Muy bien.");
  assert.equal(p.fix, "It's 'un café', not 'una café'. You'll get it!");
});

test("parseTagged handles a reply that leaves out the ES: label", () => {
  const p = parseTagged("¡Excelente! Camarero es un buen trabajo.\nEN: Great! Being a waiter is a good job.\nFIX: none");
  assert.equal(p.es, "¡Excelente! Camarero es un buen trabajo.");
  assert.equal(p.en, "Great! Being a waiter is a good job.");
  assert.equal(p.fix, null);
  assert.equal(p.esDone, true);
  assert.deepEqual(finalizeReply("Muy bien.\nEN: Very good.\nFIX: Say 'estoy', not 'está'."), {
    reply_es: "Muy bien.",
    reply_en: "Very good.",
    correction: "Say 'estoy', not 'está'.",
  });
});

test("parseTagged shows nothing while the ES: label is still arriving", () => {
  for (const partial of ["", "E", "ES", "ES:", " es: "]) assert.equal(parseTagged(partial).es, "", JSON.stringify(partial));
  assert.equal(parseTagged("ES: Ho").es, "Ho");
});

test("finalizeReply handles tagged, JSON and untagged replies", () => {
  assert.deepEqual(finalizeReply("ES: Hola.\nEN: Hi.\nFIX: none"), { reply_es: "Hola.", reply_en: "Hi.", correction: null });
  assert.deepEqual(finalizeReply('{"reply_es":"Hola","reply_en":"Hi","correction":null}'), {
    reply_es: "Hola",
    reply_en: "Hi",
    correction: null,
  });
  assert.equal(finalizeReply("¡Hola! ¿Cómo estás?").reply_es, "¡Hola! ¿Cómo estás?");
  assert.equal(looksLikeJson('  {"reply_es"'), true);
});

test("takeSentences only returns sentences that are complete", () => {
  const a = takeSentences("¡Hola! ¿Qué qui", 0, false);
  assert.deepEqual(a.sentences, ["¡Hola!"]);
  const b = takeSentences("¡Hola! ¿Qué quieres tomar? Yo", a.next, false);
  assert.deepEqual(b.sentences, ["¿Qué quieres tomar?"]);
  const c = takeSentences("¡Hola! ¿Qué quieres tomar? Yo invito.", b.next, true);
  assert.deepEqual(c.sentences, ["Yo invito."]);
});

test("takeSentences waits when the end mark is the last character so far", () => {
  assert.deepEqual(takeSentences("Hola.", 0, false).sentences, []);
  assert.deepEqual(takeSentences("Hola.", 0, true).sentences, ["Hola."]);
});

test("takeSentences keeps closing quotes and repeated marks with the sentence", () => {
  assert.deepEqual(takeSentences('Dijo "¡Qué caro!" y se fue', 0, false).sentences, ['Dijo "¡Qué caro!"']);
  assert.deepEqual(takeSentences("¿¡En serio?! Vale", 0, false).sentences, ["¿¡En serio?!"]);
});

import { missionInstructions, parseGoals } from "../src/lib/talkFormat.ts";
import { MISSIONS } from "../src/data/missions.ts";
import { SCENARIOS } from "../src/data/lessons.ts";
import { parseSavedTalk } from "../src/lib/talkResume.ts";

test("mission GOALS line: parsed, kept out of the correction, out-of-range numbers dropped", () => {
  const text = "ES: ¡Perfecto! ¿Algo más?\nEN: Perfect! Anything else?\nFIX: none\nGOALS: 1, 3, 3, 7";
  assert.deepEqual(parseGoals(text, 3), [1, 3]);
  const r = finalizeReply(text);
  assert.equal(r.correction, null);
  assert.equal(r.reply_en, "Perfect! Anything else?");
  assert.deepEqual(parseGoals("ES: Hola\nEN: Hi\nFIX: none\nGOALS: none", 3), []);
  assert.deepEqual(parseGoals("ES: Hola\nEN: Hi\nFIX: none", 3), []);
  const withFix = finalizeReply("ES: Bien\nEN: Good\nFIX: It's 'quiero', not 'quero'.\nGOALS: 2");
  assert.equal(withFix.correction, "It's 'quiero', not 'quero'.");
  // A model that skips EN still doesn't leak GOALS into the reply.
  assert.equal(parseTagged("ES: Hola\nGOALS: 1").es, "Hola");
});

test("missions: every mission belongs to a real scene and has 3–4 goals with hints", () => {
  const ids = new Set(SCENARIOS.map((s) => s.id));
  for (const [id, goals] of Object.entries(MISSIONS)) {
    assert.ok(ids.has(id), `${id} is not a scenario`);
    assert.ok(goals.length >= 3 && goals.length <= 4, id);
    for (const g of goals) assert.ok(g.en && g.hint, id);
  }
  const text = missionInstructions(MISSIONS.cafe);
  assert.match(text, /1\. Order a drink/);
  assert.match(text, /GOALS:/);
});

test("saved talk keeps mission goals", () => {
  const raw = JSON.stringify({ conversationId: "c", scenarioId: "cafe", savedAt: 1000, goals: [1, "x", 2], turns: [{ role: "user", content: "hola" }] });
  assert.deepEqual(parseSavedTalk(raw, 2000)?.goals, [1, 2]);
});

test("parseTagged never shows the GOALS line as a correction when FIX is empty", () => {
  const p = parseTagged("ES: Hola, soy Lola. ¿Cómo te llamas?\nEN: Hi, I'm Lola. What's your name?\nFIX:\nGOALS: none");
  assert.equal(p.es, "Hola, soy Lola. ¿Cómo te llamas?");
  assert.equal(p.fix, null);
});

test("parseTagged keeps an empty EN from swallowing the FIX line", () => {
  const p = parseTagged("ES: Hola.\nEN:\nFIX: none\nGOALS: none");
  assert.equal(p.en, "");
  assert.equal(p.fix, null);
});

test("parseTagged drops a label that lands inside FIX", () => {
  assert.equal(parseTagged("ES: Hola.\nEN: Hi.\nFIX: GOALS: none").fix, null);
});

test("parseTagged still reads text that starts on the line after its label", () => {
  const p = parseTagged("ES:\nHola, Tushan.\nEN:\nHello, Tushan.\nFIX: none");
  assert.equal(p.es, "Hola, Tushan.");
  assert.equal(p.en, "Hello, Tushan.");
});
