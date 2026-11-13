import { test } from "node:test";
import assert from "node:assert/strict";
import { pickFast, type Speed } from "../src/lib/openrouter.ts";
import { RESUME_FOR_MS, parseSavedTalk } from "../src/lib/talkResume.ts";
import { SCENARIOS } from "../src/data/lessons.ts";

const NOW = 10_000_000;

test("pickFast: fastest recent models first, at most 2", () => {
  const entries: [string, Speed][] = [
    ["slow", { ms: 5_000, at: NOW }],
    ["fast", { ms: 900, at: NOW }],
    ["mid", { ms: 2_000, at: NOW }],
  ];
  assert.deepEqual(pickFast(entries, NOW), ["fast", "mid"]);
});

test("pickFast: skips too slow, stale and blocked models", () => {
  const entries: [string, Speed][] = [
    ["tooSlow", { ms: 9_000, at: NOW }],
    ["stale", { ms: 500, at: NOW - 31 * 60_000 }],
    ["bad", { ms: 400, at: NOW }],
    ["ok", { ms: 1_500, at: NOW }],
  ];
  assert.deepEqual(pickFast(entries, NOW, (id) => id === "bad"), ["ok"]);
  assert.deepEqual(pickFast([], NOW), []);
});

const saved = (over: object = {}) =>
  JSON.stringify({
    conversationId: "c1",
    scenarioId: "cafe",
    savedAt: NOW,
    turns: [
      { role: "assistant", content: "¡Hola!" },
      { role: "user", content: "Un café", correction: null },
      { role: "system", content: "nope" },
    ],
    ...over,
  });

test("parseSavedTalk: keeps a recent conversation and drops bad turns", () => {
  const t = parseSavedTalk(saved(), NOW + 1000);
  assert.ok(t);
  assert.equal(t.conversationId, "c1");
  assert.equal(t.turns.length, 2);
});

test("parseSavedTalk: rejects old, malformed or unanswered conversations", () => {
  assert.equal(parseSavedTalk(null, NOW), null);
  assert.equal(parseSavedTalk("{oops", NOW), null);
  assert.equal(parseSavedTalk(saved(), NOW + RESUME_FOR_MS + 1), null);
  assert.equal(parseSavedTalk(saved({ conversationId: 5 }), NOW), null);
  assert.equal(parseSavedTalk(saved({ turns: [{ role: "assistant", content: "¡Hola!" }] }), NOW), null);
});

test("every Talk scene has a written opener ending in a question", () => {
  for (const s of SCENARIOS) {
    assert.ok(s.opener.es.trim() && s.opener.en.trim(), s.id);
    assert.ok(s.opener.es.trim().endsWith("?"), s.id);
  }
});
