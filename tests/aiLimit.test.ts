import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_AI_DAILY_LIMIT, aiDailyLimit, limitMessage, countAiRequest } from "../src/lib/aiLimit.ts";

/** A stand-in for the Supabase client that answers use_ai() like the database would. */
function fakeClient(answer: { data?: unknown; error?: { message: string } | null } | "throw") {
  const calls: number[] = [];
  return {
    calls,
    rpc(_fn: "use_ai", args: { p_limit: number }) {
      calls.push(args.p_limit);
      if (answer === "throw") return Promise.reject(new Error("network"));
      return Promise.resolve({ data: answer.data ?? null, error: answer.error ?? null });
    },
  };
}

test("aiDailyLimit: 30 unless AI_DAILY_LIMIT is a whole number from 1 up", () => {
  assert.equal(DEFAULT_AI_DAILY_LIMIT, 30);
  assert.equal(aiDailyLimit(undefined), 30);
  assert.equal(aiDailyLimit(""), 30);
  assert.equal(aiDailyLimit("0"), 30);
  assert.equal(aiDailyLimit("-5"), 30);
  assert.equal(aiDailyLimit("2.5"), 30);
  assert.equal(aiDailyLimit("abc"), 30);
  assert.equal(aiDailyLimit("50"), 50);
});

test("countAiRequest: lets the request through while under the limit", async () => {
  const db = fakeClient({ data: [{ allowed: true, used: 3 }] });
  assert.deepEqual(await countAiRequest(db, { email: "learner@example.com" }, { limit: 30, adminEmails: "" }), { allowed: true });
  assert.deepEqual(db.calls, [30]);
});

test("countAiRequest: refuses with a clear message once the limit is reached", async () => {
  const db = fakeClient({ data: [{ allowed: false, used: 30 }] });
  const result = await countAiRequest(db, { email: "learner@example.com" }, { limit: 30, adminEmails: "" });
  assert.equal(result.allowed, false);
  assert.equal(!result.allowed && result.error, limitMessage(30));
  assert.match(limitMessage(30), /30 AI requests/);
});

test("countAiRequest: admins are never counted or limited", async () => {
  const db = fakeClient({ data: [{ allowed: false, used: 99 }] });
  const result = await countAiRequest(db, { email: "Boss@Example.com" }, { limit: 30, adminEmails: "other@x.com, boss@example.com" });
  assert.deepEqual(result, { allowed: true });
  assert.deepEqual(db.calls, []);
});

test("countAiRequest: if the count can't be read (migration not run yet), the request goes ahead", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    const missing = fakeClient({ error: { message: "function public.use_ai(integer) does not exist" } });
    assert.deepEqual(await countAiRequest(missing, { email: "a@b.c" }, { limit: 30, adminEmails: "" }), { allowed: true });
    assert.deepEqual(await countAiRequest(fakeClient("throw"), { email: "a@b.c" }, { limit: 30, adminEmails: "" }), { allowed: true });
  } finally {
    console.error = quiet;
  }
});

test("every AI route checks the daily limit", () => {
  for (const route of ["chat", "call/session", "call/help", "word", "lessons/generate"]) {
    const src = readFileSync(new URL(`../src/app/api/${route}/route.ts`, import.meta.url), "utf8");
    assert.match(src, /countAiRequest\(supabase, user\)/, `${route} should call countAiRequest`);
    assert.match(src, /status: 429/, `${route} should answer 429 at the limit`);
  }
});

test("migration 0017: locked-down table and a function only signed-in learners can call", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0017_ai_daily_limit.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE public\.ai_usage ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(sql, /CREATE POLICY/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.use_ai\(int\) FROM public, anon/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.use_ai\(int\) TO authenticated/);
});
