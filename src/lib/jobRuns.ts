import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The run log for automated jobs (job_runs, shown at /admin/runs). Each call of a job's route gets one row:
 * "running" when it starts, then "ok" or "error" with what it did. A row still "running" after a few minutes
 * means the call was cut off (Vercel's time limit, a crash). Calls with a wrong secret are logged as
 * "rejected" (at most one per job every 10 minutes), which shows a GitHub secret that doesn't match.
 * Logging never breaks the job: if job_runs is missing (migration 0012 not run) it just does nothing.
 */

export type JobId = "adaptive-daily" | "reminders";

export type JobInfo = { id: JobId; name: string; schedule: string; everyHours: number; workflow: string };

export const JOBS: readonly JobInfo[] = [
  { id: "adaptive-daily", name: "Daily learning job", schedule: "Every day at 00:20 UTC", everyHours: 24, workflow: "adaptive-daily.yml" },
  { id: "reminders", name: "Practice reminders", schedule: "Every hour at :07", everyHours: 1, workflow: "reminders.yml" },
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
    if (error || !data) return null;
    return { id: data.id as string, at };
  } catch {
    return null;
  }
}

export async function finishRun(
  admin: SupabaseClient,
  run: { id: string; at: number } | null,
  result: { ok: boolean; summary?: unknown; error?: string | null },
) {
  if (!run) return;
  const now = Date.now();
  try {
    await admin
      .from("job_runs")
      .update({
      status: result.ok ? "ok" : "error",
      finished_at: new Date(now).toISOString(),
      duration_ms: now - run.at,
      summary: result.summary && typeof result.summary === "object" ? result.summary : null,
      error: result.ok ? null : (result.error ?? "Failed").slice(0, 2000),
    })
      .eq("id", run.id);
  } catch {
    // The log is best effort; the job's own answer still goes back.
  }
}

/** Logs a call with a wrong or missing secret, at most once per job every 10 minutes. */
export async function logRejected(admin: SupabaseClient, job: JobId, origin: ReturnType<typeof runOrigin>) {
  try {
    const since = new Date(Date.now() - REJECT_LOG_GAP_MS).toISOString();
    const { data, error } = await admin.from("job_runs").select("id").eq("job", job).eq("status", "rejected").gte("started_at", since).limit(1);
    if (error || data?.length) return;
    const at = new Date().toISOString();
    await admin.from("job_runs").insert({
      job,
      status: "rejected",
      ...origin,
      started_at: at,
      finished_at: at,
      duration_ms: 0,
      error: "Wrong or missing secret: the GitHub secret doesn't match the one in Vercel.",
    });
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
      label: "Reminder keys",
      ok: has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has("VAPID_PRIVATE_KEY") && has("VAPID_SUBJECT") && has("REMINDER_CRON_SECRET"),
      hint: "Only for practice reminders: see the README's Practice reminders section.",
    },
  ];
}
