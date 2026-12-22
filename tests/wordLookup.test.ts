import { test } from "node:test";
import assert from "node:assert/strict";
import { STORIES } from "../src/data/stories.ts";
import { GLOSSARY } from "../src/data/glossary.ts";
import { splitWords } from "../src/lib/splitWords.ts";
import { lookupWord } from "../src/lib/wordLookup.ts";
import { MAX_SENTENCE, parseWordReply, wordPrompt } from "../src/lib/wordAi.ts";

test("splitWords: words and gaps, and joining them gives the sentence back", () => {
  const text = "¿Qué pasó? ¡Llegué a las 8, Tomás!";
  const pieces = splitWords(text);
  assert.equal(pieces.map((p) => p.text).join(""), text);
  assert.deepEqual(
    pieces.filter((p) => p.word).map((p) => p.text),
    ["Qué", "pasó", "Llegué", "a", "las", "Tomás"],
  );
});

test("every word in every story has a meaning, without AI", () => {
  const missing = new Set<string>();
  for (const story of STORIES) {
    for (const line of story.lines) {
      for (const piece of splitWords(line.es)) if (piece.word && !lookupWord(piece.text)) missing.add(piece.text);
    }
  }
  assert.deepEqual([...missing], []);
});

test("glossary: every entry has a meaning, and a base form comes with its own", () => {
  for (const [word, entry] of GLOSSARY) {
    assert.equal(word, word.toLowerCase());
    assert.ok(entry.meaning.length > 0, word);
    assert.equal(entry.base === undefined, entry.baseMeaning === undefined, word);
    if (entry.base !== undefined) assert.ok(entry.base.length > 0 && entry.baseMeaning, word);
  }
});

test("lookupWord: capitals, verb forms save the infinitive, nouns save their article", () => {
  assert.equal(lookupWord("Quiero")?.save.term, "querer");
  assert.match(lookupWord("quiere")?.meaning ?? "", /to want \(he \/ she \/ you, formal, present\)/);
  assert.deepEqual(lookupWord("leche")?.save, { term: "la leche", translation: "the milk" });
  assert.deepEqual(lookupWord("CAMARONES")?.save, { term: "camarón", translation: "shrimp" });
  assert.equal(lookupWord("xyzzy"), null);
});

test("lookupWord: common little words beat rarer readings", () => {
  assert.match(lookupWord("como")?.meaning ?? "", /^like/); // not "I eat"
  assert.match(lookupWord("para")?.meaning ?? "", /^for/);
});

test("parseWordReply: only short, complete answers get through", () => {
  assert.deepEqual(parseWordReply({ meaning: " they  grew ", base: "crecer", base_meaning: "to grow" }, "crecieron"), {
    meaning: "they grew",
    save: { term: "crecer", translation: "to grow" },
  });
  assert.deepEqual(parseWordReply({ meaning: "growth" }, "crecimiento"), { meaning: "growth", save: { term: "crecimiento", translation: "growth" } });
  assert.equal(parseWordReply({ meaning: "x".repeat(500) }, "a"), null);
  assert.equal(parseWordReply(null, "a"), null);
  assert.ok(MAX_SENTENCE >= 320, "a whole news summary fits");
  assert.match(wordPrompt("sol", "Hace sol.").user, /"word":"sol"/);
});
