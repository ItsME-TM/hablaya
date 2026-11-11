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
