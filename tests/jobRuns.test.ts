import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  JOBS,
  httpLabel,
  isAdminEmail,
  isJobId,
  jobHealth,
  jobSecret,
  manualRunBody,
  runOrigin,
  setupChecks,
  shownStatus,
  summaryLine,
  type JobRun,
} from "../src/lib/jobRuns.ts";

const now = new Date("2026-12-17T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
const run = (over: Partial<JobRun>): JobRun => ({
  id: Math.random().toString(36).slice(2),
  job: "adaptive-daily",
  status: "ok",
  trigger: "schedule",
  run_url: null,
  started_at: ago(60),
  finished_at: ago(59),
  duration_ms: 1200,
  summary: null,
  error: null,
  ...over,
});
const daily = JOBS.find((j) => j.id === "adaptive-daily")!;

test("isAdminEmail matches the list, any case, nothing when unset", () => {
  assert.equal(isAdminEmail("Me@Mail.com", " me@mail.com , other@x.io"), true);
  assert.equal(isAdminEmail("other@x.io", "me@mail.com,other@x.io"), true);
  assert.equal(isAdminEmail("someone@else.com", "me@mail.com"), false);
  assert.equal(isAdminEmail("me@mail.com", ""), false);
  assert.equal(isAdminEmail(null, "me@mail.com"), false);
  assert.equal(isAdminEmail(undefined, ""), false);
});

test("runOrigin keeps only a safe trigger and a GitHub run link", () => {
  const ok = runOrigin(new Headers({ "x-run-trigger": "workflow_dispatch", "x-run-url": "https://github.com/ItsME-TM/hablaya/actions/runs/123456" }));
  assert.deepEqual(ok, { trigger: "workflow_dispatch", run_url: "https://github.com/ItsME-TM/hablaya/actions/runs/123456" });
  const bad = runOrigin(new Headers({ "x-run-trigger": "<script>", "x-run-url": "https://evil.example/actions/runs/1" }));
  assert.deepEqual(bad, { trigger: null, run_url: null });
  assert.deepEqual(runOrigin(new Headers()), { trigger: null, run_url: null });
});

test("a running call older than 5 minutes shows as cut off", () => {
  assert.equal(shownStatus({ status: "running", started_at: ago(2) }, now), "running");
  assert.equal(shownStatus({ status: "running", started_at: ago(6) }, now), "cut off");
  assert.equal(shownStatus({ status: "error", started_at: ago(600) }, now), "error");
});

test("jobHealth: never, ok, failing, cut off, late", () => {
  assert.equal(jobHealth(daily, [], now).state, "never");
  assert.equal(jobHealth(daily, [run({})], now).state, "ok");

  const failing = jobHealth(daily, [run({ status: "error", error: "2 learner(s) failed." }), run({ started_at: ago(1500) })], now);
  assert.equal(failing.state, "failing");
  assert.match(failing.message, /2 learner\(s\) failed/);
  assert.equal(failing.failures7d, 1);
  assert.ok(failing.lastOk);

  const cut = jobHealth(daily, [run({ status: "running", started_at: ago(30), finished_at: null })], now);
  assert.equal(cut.state, "failing");
  assert.match(cut.message, /stopped without finishing/);

  // A call in progress doesn't hide the result of the one before it.
  const busy = jobHealth(daily, [run({ status: "running", started_at: ago(1), finished_at: null }), run({ started_at: ago(5) })], now);
  assert.equal(busy.state, "ok");

  // Daily job: late after 37 hours with no call.
  assert.equal(jobHealth(daily, [run({ started_at: ago(36 * 60) })], now).state, "ok");
  assert.equal(jobHealth(daily, [run({ started_at: ago(38 * 60) })], now).state, "late");

  // Only this job's runs count.
  assert.equal(jobHealth(daily, [run({ job: "reminders", status: "error" })], now).state, "never");
});

test("summaryLine flattens counts and skips long text", () => {
  assert.equal(summaryLine(null), "");
  assert.equal(
    summaryLine({ done: 3, cards: 4, more: false, day: "2026-12-16", first_error: "x".repeat(80), cleaned: { daily_rolled_up: 12 } }),
    "done: 3 · cards: 4 · more: false · day: 2026-12-16 · daily rolled up: 12",
  );
  assert.equal(summaryLine({ a: 1, b: 2, c: 3 }, 2), "a: 1 · b: 2");
});

test("setupChecks only says whether settings exist", () => {
  const empty = setupChecks({});
  assert.ok(empty.every((c) => !c.ok));
  const set = setupChecks({ SUPABASE_SERVICE_ROLE_KEY: "x", ADAPTIVE_CRON_SECRET: "y", GEMINI_API_KEY: "z" });
  assert.deepEqual(
    set.map((c) => c.ok),
    [true, true, true, false],
  );
  assert.ok(set.every((c) => !JSON.stringify(c).includes('"x"')));
});

test("the run log table matches the migration", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0012_adaptive_daily.sql", import.meta.url), "utf8");
  assert.match(sql, /create table if not exists public\.job_runs/);
  for (const col of ["job", "status", "trigger", "run_url", "started_at", "finished_at", "duration_ms", "summary", "error"]) {
    assert.match(sql, new RegExp(`\\b${col}\\b`), col);
  }
  for (const s of ["running", "ok", "error", "rejected"]) assert.match(sql, new RegExp(`'${s}'`));
  assert.match(sql, /alter table public\.job_runs enable row level security/);
});

test("Run now passes on only a valid day and cursor, and only for the daily job", () => {
  const cursor = "3f2b8c1e-0d4a-4b7e-9c11-2a6f5e8d7b90";
  assert.deepEqual(manualRunBody("adaptive-daily", { day: "2026-12-16", cursor, extra: "x" }), { day: "2026-12-16", cursor });
  assert.deepEqual(manualRunBody("adaptive-daily", { day: "16/12/2026", cursor: "1; drop table" }), {});
  assert.deepEqual(manualRunBody("adaptive-daily", { day: "2026-13-45" }), {});
  assert.deepEqual(manualRunBody("adaptive-daily", null), {});
  assert.deepEqual(manualRunBody("reminders", { day: "2026-12-16" }), {});
});

test("Run now uses the same secret each job's route checks", () => {
  assert.equal(jobSecret("adaptive-daily", { ADAPTIVE_CRON_SECRET: "a", REMINDER_CRON_SECRET: "r" }), "a");
  assert.equal(jobSecret("adaptive-daily", { REMINDER_CRON_SECRET: "r" }), "r");
  assert.equal(jobSecret("reminders", { ADAPTIVE_CRON_SECRET: "a" }), null);
  assert.equal(jobSecret("reminders", { REMINDER_CRON_SECRET: " " }), null);
  assert.equal(jobSecret("news", { ADAPTIVE_CRON_SECRET: "a", REMINDER_CRON_SECRET: "r" }), "a");
  assert.equal(jobSecret("news", { REMINDER_CRON_SECRET: "r" }), "r");
  assert.equal(isJobId("news"), true);
  assert.deepEqual(manualRunBody("news", { day: "2026-12-16" }), {});
  assert.equal(isJobId("reminders"), true);
  assert.equal(isJobId("drop-everything"), false);
});

test("HTTP status labels", () => {
  assert.equal(httpLabel(200), "200 OK");
  assert.equal(httpLabel(401), "401 Not allowed");
  assert.equal(httpLabel(418), "418");
  assert.equal(httpLabel(null), "");
});

test("Run now checks the admin before anything else, and the trigger it sends is kept", () => {
  const src = readFileSync(new URL("../src/app/api/admin/run/route.ts", import.meta.url), "utf8");
  assert.ok(src.indexOf("isAdminEmail(user?.email)") < src.indexOf("readJson(req)"));
  assert.match(src, /status: 404/);
  assert.equal(runOrigin(new Headers({ "x-run-trigger": "admin" })).trigger, "admin");
});

test("migration 0013 adds the HTTP status column, safe to rerun", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0013_job_runs_http_status.sql", import.meta.url), "utf8");
  assert.match(sql, /add column if not exists http_status/);
  assert.match(sql, /if not exists \(select 1 from pg_constraint/);
});
