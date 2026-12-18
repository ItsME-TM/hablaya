import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The run log for automated jobs (job_runs, shown at /admin/runs). Each call of a job's route gets one row:
 * "running" when it starts, then "ok" or "error" with what it did. A row still "running" after a few minutes
 * means the call was cut off (Vercel's time limit, a crash). Calls with a wrong secret are logged as
 * "rejected" (at most one per job every 10 minutes), which shows a GitHub secret that doesn't match.
 * Logging never breaks the job: if job_runs is missing (migration 0012 not run) it just does nothing.
 */

export type JobId = "adaptive-daily" | "reminders" | "news";

/** `where` says what calls the job: a GitHub workflow file, or a Supabase timer. */
export type JobInfo = { id: JobId; name: string; schedule: string; everyHours: number; where: string };

export const JOBS: readonly JobInfo[] = [
  { id: "adaptive-daily", name: "Daily learning job", schedule: "Every day at 00:20 UTC", everyHours: 24, where: ".github/workflows/adaptive-daily.yml" },
  { id: "reminders", name: "Practice reminders", schedule: "Every hour at :07", everyHours: 1, where: ".github/workflows/reminders.yml" },
  {
    id: "news",
    name: "Spanish news",
    schedule: "Every day at 7:00 AM and 9:00 PM Colombo",
    everyHours: 14,
    where: "Supabase timers (migration 0014_news_digest.sql)",
  },
];

export type RunStatus = "running" | "ok" | "error" | "rejected";

export type JobRun = {
  id: string;
  job: string;
  status: RunStatus;
  trigger: string | null;
  run_url: string | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  http_status?: number | null;
  summary: Record<string, unknown> | null;
  error: string | null;
};

/** A call still "running" after this long was cut off. */
export const STUCK_AFTER_MS = 5 * 60_000;
const REJECT_LOG_GAP_MS = 10 * 60_000;
const HOUR = 3_600_000;

/** Signed-in emails allowed to open /admin pages: ADMIN_EMAILS, comma separated, any case. */
export function isAdminEmail(email: string | null | undefined, adminEmails = process.env.ADMIN_EMAILS ?? ""): boolean {
  if (!email) return false;
  const list = adminEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

/** Where the call came from, as the GitHub workflow says it in headers. Only safe, short values are kept. */
export function runOrigin(headers: Headers): { trigger: string | null; run_url: string | null } {
  const trigger = headers.get("x-run-trigger");
  const url = headers.get("x-run-url");
  return {
    trigger: trigger && /^[a-z_]{1,40}$/.test(trigger) ? trigger : null,
    run_url: url && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+(\/attempts\/\d+)?$/.test(url) ? url : null,
  };
}

export function errorText(err: unknown): string {
  const text = err instanceof Error ? err.message : typeof err === "string" ? err : JSON.stringify(err);
  return (text || "Unknown error").slice(0, 2000);
}

export async function startRun(admin: SupabaseClient, job: JobId, origin: ReturnType<typeof runOrigin>): Promise<{ id: string; at: number } | null> {
  const at = Date.now();
  try {
    const { data, error } = await admin
      .from("job_runs")
      .insert({ job, status: "running", ...origin, started_at: new Date(at).toISOString() })
      .select("id")
      .single();
    if (error || !data) {
      console.error(`[job_runs] couldn't log the start of ${job}:`, error?.message ?? "no row");
      return null;
    }
    return { id: data.id as string, at };
  } catch {
    return null;
  }
}

export async function finishRun(
  admin: SupabaseClient,
  run: { id: string; at: number } | null,
  result: { ok: boolean; httpStatus?: number; summary?: unknown; error?: string | null },
) {
  if (!run) return;
  const now = Date.now();
  const row: Record<string, unknown> = {
    status: result.ok ? "ok" : "error",
    finished_at: new Date(now).toISOString(),
    duration_ms: now - run.at,
    summary: result.summary && typeof result.summary === "object" ? result.summary : null,
    error: result.ok ? null : (result.error ?? "Failed").slice(0, 2000),
  };
  if (validStatus(result.httpStatus)) row.http_status = result.httpStatus;
  try {
    const { error } = await admin.from("job_runs").update(row).eq("id", run.id);
    // Before migration 0013 there's no http_status column: save the rest.
    if (error && "http_status" in row && /http_status/.test(error.message)) {
      delete row.http_status;
      const retry = await admin.from("job_runs").update(row).eq("id", run.id);
      if (retry.error) console.error("[job_runs] couldn't log the end of a run:", retry.error.message);
    } else if (error) {
      console.error("[job_runs] couldn't log the end of a run:", error.message);
    }
  } catch (err) {
    // The log is best effort; the job's own answer still goes back.
    console.error("[job_runs] couldn't log the end of a run:", errorText(err));
  }
}

function validStatus(n: unknown): n is number {
  return Number.isInteger(n) && (n as number) >= 100 && (n as number) <= 599;
}

/** Logs a call with a wrong or missing secret, at most once per job every 10 minutes. */
export async function logRejected(admin: SupabaseClient, job: JobId, origin: ReturnType<typeof runOrigin>) {
  try {
    const since = new Date(Date.now() - REJECT_LOG_GAP_MS).toISOString();
    const { data, error } = await admin.from("job_runs").select("id").eq("job", job).eq("status", "rejected").gte("started_at", since).limit(1);
    if (error || data?.length) return;
    const at = new Date().toISOString();
    const row: Record<string, unknown> = {
      job,
      status: "rejected",
      ...origin,
      started_at: at,
      finished_at: at,
      duration_ms: 0,
      http_status: 401,
      error: "Wrong or missing secret: the GitHub secret doesn't match the one in Vercel.",
    };
    const { error: insertError } = await admin.from("job_runs").insert(row);
    if (insertError && /http_status/.test(insertError.message)) {
      delete row.http_status;
      await admin.from("job_runs").insert(row);
    }
  } catch {
    // best effort
  }
}

/** How a call shows on the panel: a "running" row that's too old was cut off. */
export function shownStatus(run: Pick<JobRun, "status" | "started_at">, now: Date): RunStatus | "cut off" {
  if (run.status === "running" && now.getTime() - Date.parse(run.started_at) > STUCK_AFTER_MS) return "cut off";
  return run.status;
}

export type JobHealth = {
  state: "ok" | "failing" | "late" | "never";
  last: JobRun | null;
  lastOk: JobRun | null;
  failures7d: number;
  message: string;
};

/**
 * One job's health from its recent runs (newest first): failing when the newest finished call failed,
 * late when nothing ran for 1.5 schedule periods plus an hour (GitHub didn't call, or its secrets are missing).
 */
export function jobHealth(job: JobInfo, runs: readonly JobRun[], now: Date): JobHealth {
  const mine = runs.filter((r) => r.job === job.id);
  const last = mine[0] ?? null;
  const lastOk = mine.find((r) => r.status === "ok") ?? null;
  const weekAgo = now.getTime() - 7 * 24 * HOUR;
  const failures7d = mine.filter((r) => Date.parse(r.started_at) >= weekAgo && shownStatus(r, now) !== "ok" && shownStatus(r, now) !== "running").length;
  if (!last) {
    return { state: "never", last, lastOk, failures7d, message: "No calls logged yet. Check the setup list above and the GitHub workflow." };
  }
  const newestDone = mine.find((r) => shownStatus(r, now) !== "running");
  if (newestDone && shownStatus(newestDone, now) !== "ok") {
    const why = shownStatus(newestDone, now) === "cut off" ? "It stopped without finishing (time limit or crash)." : (newestDone.error ?? "It failed.");
    return { state: "failing", last, lastOk, failures7d, message: `Last call failed. ${why}` };
  }
  const lateAfter = (job.everyHours * 1.5 + 1) * HOUR;
  if (now.getTime() - Date.parse(last.started_at) > lateAfter) {
    return {
      state: "late",
      last,
      lastOk,
      failures7d,
      message: "No call for longer than its schedule. GitHub may have skipped it, or the workflow's secrets are missing.",
    };
  }
  return { state: "ok", last, lastOk, failures7d, message: "Working." };
}

/** A short word for an HTTP status, for the panel. */
export function httpLabel(status: number | null | undefined): string {
  if (!status) return "";
  const words: Record<number, string> = {
    200: "OK",
    401: "Not allowed",
    404: "Not found",
    500: "Server error",
    502: "Bad gateway",
    503: "Not set up",
    504: "Timed out",
  };
  return `${status}${words[status] ? ` ${words[status]}` : ""}`;
}

/** The first few counts of a run's summary as short "key: value" text. */
export function summaryLine(summary: Record<string, unknown> | null, max = 6): string {
  if (!summary) return "";
  const parts: string[] = [];
  const add = (key: string, value: unknown) => {
    if (parts.length >= max || key === "error") return;
    if (typeof value === "number" || typeof value === "boolean") parts.push(`${key.replace(/_/g, " ")}: ${value}`);
    else if (typeof value === "string" && value.length <= 40) parts.push(`${key.replace(/_/g, " ")}: ${value}`);
    else if (value && typeof value === "object" && !Array.isArray(value)) for (const [k, v] of Object.entries(value)) add(k, v);
  };
  for (const [k, v] of Object.entries(summary)) add(k, v);
  return parts.join(" · ");
}

export type SetupCheck = { label: string; ok: boolean; hint: string };

/** Which settings the jobs need are present (never their values). */
export function setupChecks(env: Record<string, string | undefined>): SetupCheck[] {
  const has = (k: string) => !!env[k]?.trim();
  return [
    { label: "Supabase service role key", ok: has("SUPABASE_SERVICE_ROLE_KEY"), hint: "SUPABASE_SERVICE_ROLE_KEY in Vercel. Both jobs and this page need it." },
    {
      label: "Job secret",
      ok: has("ADAPTIVE_CRON_SECRET") || has("REMINDER_CRON_SECRET"),
      hint: "ADAPTIVE_CRON_SECRET in Vercel, with the same value as the GitHub secret.",
    },
    { label: "AI key for Review cards", ok: has("GEMINI_API_KEY") || has("OPENROUTER_API_KEY"), hint: "GEMINI_API_KEY (or OPENROUTER_API_KEY) in Vercel." },
    {
      label: "Phone notification keys",
      ok: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has("VAPID_PRIVATE_KEY") && has("VAPID_SUBJECT") && has("REMINDER_CRON_SECRET"),
      hint: "For practice reminders and the Spanish news: see the README's Practice reminders section.",
    },
  ];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The body a manual "Run now" may pass on: for the daily job only a valid day and cursor, nothing else. */
export function manualRunBody(job: JobId, input: unknown): Record<string, string> {
  if (job !== "adaptive-daily" || !input || typeof input !== "object") return {};
  const { day, cursor } = input as Record<string, unknown>;
  const body: Record<string, string> = {};
  if (typeof day === "string" && DAY.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`))) body.day = day;
  if (typeof cursor === "string" && UUID.test(cursor)) body.cursor = cursor;
  return body;
}

/** The secret a job's route checks, as the server has it. */
export function jobSecret(job: JobId, env: Record<string, string | undefined>): string | null {
  const s = job === "reminders" ? env.REMINDER_CRON_SECRET : env.ADAPTIVE_CRON_SECRET || env.REMINDER_CRON_SECRET;
  return s?.trim() ? s : null;
}

export function isJobId(v: unknown): v is JobId {
  return JOBS.some((j) => j.id === v);
}
