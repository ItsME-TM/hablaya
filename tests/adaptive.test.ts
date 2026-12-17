import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FOCUS_SIZE,
  MAX_CALL_LINES_PER_RUN,
  MAX_CARDS_PER_RUN,
  RETENTION,
  cardsPrompt,
  dailyCounts,
  dailyLevel,
  daysToProcess,
  focusIsFresh,
  focusPromptLines,
  isDay,
  isStale,
  learnerLines,
  parseCards,
  parseDayStats,
  pickFocus,
  shiftDay,
  utcDay,
  type WordRow,
} from "../src/lib/adaptive.ts";
import { CALL_LOG_MAX_CHARS, CALL_LOG_MAX_LINES, cleanCallLines } from "../src/lib/callLog.ts";
import { buildCallInstructions } from "../src/lib/callConfig.ts";

const NOW = new Date("2026-12-17T00:20:00Z");

test("days: UTC helpers and validation", () => {
  assert.equal(utcDay(NOW), "2026-12-17");
  assert.equal(shiftDay("2026-12-01", -1), "2026-11-30");
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
  assert.ok(isDay("2026-02-28"));
  assert.ok(!isDay("2026-02-30"));
  assert.ok(!isDay("17-12-2026"));
  assert.ok(!isDay(20261217));
});

test("daysToProcess: first run does yesterday only", () => {
  assert.deepEqual(daysToProcess(null, NOW), ["2026-12-16"]);
});

test("daysToProcess: nothing to do when yesterday is done", () => {
  assert.deepEqual(daysToProcess("2026-12-16", NOW), []);
  assert.deepEqual(daysToProcess("2026-12-17", NOW), []);
});

test("daysToProcess: catches up missed days oldest first, at most 7", () => {
  assert.deepEqual(daysToProcess("2026-12-13", NOW), ["2026-12-14", "2026-12-15", "2026-12-16"]);
  const long = daysToProcess("2026-11-01", NOW);
  assert.equal(long.length, 7);
  assert.equal(long[0], "2026-12-10");
  assert.equal(long[6], "2026-12-16");
});

test("dailyLevel: needs 6 answers before it moves the base level", () => {
  assert.equal(dailyLevel(60, 0, { turns: 5, corrections: 5 }), 2);
  assert.equal(dailyLevel(60, 0, { turns: 10, corrections: 5 }), 1);
  assert.equal(dailyLevel(60, 0, { turns: 10, corrections: 1 }), 3);
  assert.equal(dailyLevel(60, 0, { turns: 10, corrections: 3 }), 2);
});

test("dailyLevel: stays between 1 and 5", () => {
  assert.equal(dailyLevel(0, 0, { turns: 20, corrections: 20 }), 1);
  assert.equal(dailyLevel(900, 50, { turns: 20, corrections: 0 }), 5);
});

const word = (term: string, w: Partial<WordRow> = {}): WordRow => ({
  term,
  times_correct: 0,
  times_wrong: 0,
  repetitions: 0,
  last_score: null,
  next_review: "2027-01-01T00:00:00Z",
  ...w,
});

test("pickFocus: struggling words first, then overdue, no repeats, capped", () => {
  const words = [
    word("hola", { times_correct: 9, repetitions: 5 }),
    word("perro", { times_wrong: 4, times_correct: 1 }),
    word("gato", { times_wrong: 1, times_correct: 3, last_score: 40 }),
    word("casa", { next_review: "2026-12-10T00:00:00Z" }),
    word("mesa", { times_wrong: 2, times_correct: 2, next_review: "2026-12-01T00:00:00Z" }),
    word("libro", { next_review: "2026-12-12T00:00:00Z" }),
  ];
  const { focus, strong } = pickFocus(words, NOW);
  assert.deepEqual(focus.slice(0, 3), ["perro", "mesa", "gato"]);
  assert.deepEqual(focus.slice(3), ["casa", "libro"]);
  assert.deepEqual(strong, ["hola"]);
  const many = Array.from({ length: 30 }, (_, i) => word(`w${i}`, { times_wrong: 30 - i }));
  assert.equal(pickFocus(many, NOW).focus.length, FOCUS_SIZE);
});

test("pickFocus: a strong word that's also in focus stays out of strong", () => {
  const { focus, strong } = pickFocus([word("agua", { repetitions: 4, times_wrong: 5, times_correct: 4 })], NOW);
  assert.deepEqual(focus, ["agua"]);
  assert.deepEqual(strong, []);
});

test("parseDayStats reads numbers and numeric strings, drops junk", () => {
  const s = parseDayStats({ xp: "40", answers: 12, answers_right: -3, talk_turns: null, recent_scenes: ["cafe", 3, "taxi"] });
  assert.equal(s.xp, 40);
  assert.equal(s.answers, 12);
  assert.equal(s.answers_right, 0);
  assert.equal(s.talk_turns, 0);
  assert.deepEqual(s.recent_scenes, ["cafe", "taxi"]);
  assert.equal(parseDayStats(null).calls, 0);
});

test("dailyCounts has exactly the learner_daily counted columns", () => {
  const cols = Object.keys(dailyCounts(parseDayStats({})));
  const sql = readFileSync(new URL("../supabase/migrations/0012_adaptive_daily.sql", import.meta.url), "utf8");
  const table = sql.slice(sql.indexOf("create table if not exists public.learner_daily"), sql.indexOf("create table if not exists public.learner_monthly"));
  for (const c of cols) assert.match(table, new RegExp(`\\n  ${c} int not null`), `learner_daily has ${c}`);
  assert.ok(!cols.includes("conversations"));
  assert.ok(!cols.includes("recent_scenes"));
});

test("learnerLines keeps only the learner's lines, short and capped", () => {
  const calls = [
    { turns: [{ who: "lola", text: "¡Hola! ¿Qué quieres?" }, { who: "you", text: "  quiero un cafe  " }, { who: "you", text: "sí" }] },
    { turns: "not a list" },
    { turns: Array.from({ length: 50 }, () => ({ who: "you", text: "una mesa por favor" })) },
  ];
  const lines = learnerLines(calls);
  assert.equal(lines[0], "quiero un cafe");
  assert.ok(!lines.includes("sí"), "one-word lines are skipped");
  assert.equal(lines.length, MAX_CALL_LINES_PER_RUN);
});

test("cardsPrompt includes mistakes and call lines and asks for JSON", () => {
  const { system, user } = cardsPrompt([{ said: "yo es cansado", fix: "estoy cansado: tired is estar" }], ["quiero un cafe"]);
  assert.match(system, /JSON/);
  assert.match(system, new RegExp(`up to ${MAX_CARDS_PER_RUN}`));
  assert.match(user, /said: yo es cansado \| fix: estoy cansado/);
  assert.match(user, /- quiero un cafe/);
  assert.equal(cardsPrompt([], []).user, "Nothing today.");
});

test("parseCards keeps short clean cards, no repeats, capped", () => {
  const text = `Here you go: {"cards": [
    {"es": "Estoy cansado", "en": "I'm tired"},
    {"es": "estoy  cansado", "en": "dup"},
    {"es": "", "en": "empty"},
    {"es": "una frase demasiado larga para una tarjeta de repaso hoy", "en": "too long"},
    {"es": "Un café, por favor", "en": "A coffee, please"},
    {"es": "a", "en": "1"}, {"es": "b", "en": "2"}, {"es": "c", "en": "3"}, {"es": "d", "en": "4"}, {"es": "e", "en": "5"}
  ]}`;
  const cards = parseCards(text);
  assert.equal(cards.length, MAX_CARDS_PER_RUN);
  assert.deepEqual(cards[0], { es: "Estoy cansado", en: "I'm tired" });
  assert.deepEqual(cards[1], { es: "Un café, por favor", en: "A coffee, please" });
  assert.deepEqual(parseCards("no json"), []);
  assert.deepEqual(parseCards('{"cards": "nope"}'), []);
  assert.deepEqual(parseCards('{"cards": []}'), []);
});

test("isStale gives up on rows older than a week", () => {
  assert.ok(isStale("2026-12-09T00:00:00Z", NOW));
  assert.ok(!isStale("2026-12-12T00:00:00Z", NOW));
});

test("focus is used only while fresh", () => {
  assert.ok(focusIsFresh({ updated_at: "2026-12-15T00:00:00Z" }, NOW));
  assert.ok(!focusIsFresh({ updated_at: "2026-12-10T00:00:00Z" }, NOW));
  assert.ok(!focusIsFresh(null, NOW));
});

test("focusPromptLines: known words and other recent scenes, nothing when empty", () => {
  assert.equal(focusPromptLines([], [], "cafe"), "");
  const lines = focusPromptLines(["hola", "gracias"], ["cafe", "taxi", "airport"], "cafe");
  assert.match(lines, /use them freely: hola, gracias\./);
  assert.match(lines, /taxi, airport/);
  assert.doesNotMatch(lines, /cafe/);
});

test("call instructions carry the extra focus lines when given", () => {
  const base = {
    persona: "You are Lola.",
    tutorName: "Lola",
    scene: { title: "Café", prompt: "A café.", opener: { es: "¡Hola!" } },
    level: 2 as const,
    mild: false,
    weakList: "perro",
  };
  const without = buildCallInstructions(base);
  const withExtra = buildCallInstructions({ ...base, extra: "- They already know these well, so use them freely: hola." });
  assert.doesNotMatch(without, /use them freely/);
  assert.match(withExtra, /struggle with: perro\.\n- They already know these well/);
});

test("cleanCallLines keeps who and text only, trimmed and capped", () => {
  const lines = cleanCallLines([
    { who: "you", text: "  hola   amiga ", extra: "x" },
    { who: "lola", text: "" },
    { who: "someone", text: "hi" },
    null,
    { who: "lola", text: "a".repeat(1000) },
  ]);
  assert.deepEqual(lines[0], { who: "you", text: "hola amiga" });
  assert.equal(lines.length, 2);
  assert.equal(lines[1].text.length, CALL_LOG_MAX_CHARS);
  assert.equal(cleanCallLines(Array.from({ length: 500 }, () => ({ who: "you", text: "x" }))).length, CALL_LOG_MAX_LINES);
  assert.deepEqual(cleanCallLines("nope"), []);
});

test("retention defaults match the database function's defaults", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0012_adaptive_daily.sql", import.meta.url), "utf8");
  assert.match(sql, new RegExp(`p_daily_days int default ${RETENTION.dailyDays}`));
  assert.match(sql, new RegExp(`p_raw_days int default ${RETENTION.rawDays}`));
  assert.match(sql, new RegExp(`p_mistake_days int default ${RETENTION.mistakeDays}`));
  assert.match(sql, new RegExp(`p_call_text_days int default ${RETENTION.callTextDays}`));
  assert.match(sql, new RegExp(`p_call_days int default ${RETENTION.callDays}`));
  assert.match(sql, new RegExp(`p_chat_text_days int default ${RETENTION.chatTextDays}`));
  // Review and streaks must never be cleaned up.
  const cleanup = sql.slice(sql.indexOf("create or replace function public.adaptive_cleanup"));
  assert.doesNotMatch(cleanup, /delete from (user_words|daily_activity|lesson_progress)/);
});

test("a day asked for by hand must be finished, never swapped for another", async () => {
  const { askedDay } = await import("../src/lib/adaptive.ts");
  const now = new Date("2026-12-17T17:03:00Z");
  assert.deepEqual(askedDay(undefined, now), { day: null });
  assert.deepEqual(askedDay("", now), { day: null });
  assert.deepEqual(askedDay("2026-12-16", now), { day: "2026-12-16" });
  assert.match(askedDay("2026-12-17", now).error ?? "", /before 2026-12-17/);
  assert.match(askedDay("2026-12-20", now).error ?? "", /isn't over yet/);
  assert.match(askedDay("16/12/2026", now).error ?? "", /must look like/);
});
