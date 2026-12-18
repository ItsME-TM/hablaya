import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { JOBS, httpLabel, isAdminEmail, jobHealth, setupChecks, shownStatus, summaryLine, type JobRun } from "@/lib/jobRuns";
import { RunNow } from "@/components/RunNow";

export const dynamic = "force-dynamic";

/** Times on this page are shown in this zone (ADMIN_TIME_ZONE overrides it). */
const ZONE = process.env.ADMIN_TIME_ZONE || "Asia/Colombo";

function when(iso: string | null | undefined): string {
  if (!iso) return "never";
  try {
    return new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const TRIGGERS: Record<string, string> = { schedule: "scheduled", workflow_dispatch: "by hand on GitHub", admin: "Run now" };

function seconds(ms: number | null): string {
  if (ms == null) return "";
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

const STATUS_STYLE: Record<string, string> = {
  ok: "bg-olive/15 text-olive",
  running: "bg-sky/15 text-sky",
  error: "bg-terra/15 text-terra",
  rejected: "bg-terra/15 text-terra",
  "cut off": "bg-terra/15 text-terra",
  failing: "bg-terra/15 text-terra",
  late: "bg-saffron/25",
  never: "bg-line",
};

function Badge({ label }: { label: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[label] ?? "bg-line"}`}>{label}</span>;
}

/**
 * Admin run log: how each automated job went (daily learning job, practice reminders, Spanish news), so a broken step is
 * easy to find. Only for the emails in ADMIN_EMAILS; everyone else gets "not found". Reads job_runs and
 * adaptive_runs with the service role key, because learners can't read those tables.
 */
export default async function RunsPage() {
  const { user } = await getUser();
  if (!isAdminEmail(user?.email)) notFound();

  const checks = setupChecks(process.env);
  const admin = createAdminClient();
  const now = new Date();

  let runs: JobRun[] = [];
  let days: { day: string; finished_at: string | null; users: number; cards_added: number; error: string | null }[] = [];
  let tableError: string | null = null;
  let newsReady = false;
  if (admin) {
    const [runsRes, daysRes, newsRes] = await Promise.all([
      admin
        .from("job_runs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(300),
      admin.from("adaptive_runs").select("day, finished_at, users, cards_added, error").order("day", { ascending: false }).limit(14),
      admin.from("news_settings").select("id").limit(1),
    ]);
    newsReady = !newsRes.error && !!newsRes.data?.length;
    if (runsRes.error) tableError = runsRes.error.message;
    runs = (runsRes.data ?? []) as JobRun[];
    days = (daysRes.data ?? []) as typeof days;
  }

  return (
    <div className="pb-10">
      <header className="flex items-center gap-3">
        <Link href="/settings" className="text-muted">
          ← Settings
        </Link>
      </header>
      <h1 className="mt-2 text-2xl font-bold">Automation runs</h1>
      <p className="text-sm text-muted">Times in {ZONE}. Run now calls a job here and logs it like a scheduled run.</p>

      <section className="card mt-4 p-4">
        <h2 className="font-semibold">Setup</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {checks.map((c) => (
            <li key={c.label}>
              {c.ok ? "✅" : "❌"} {c.label}
              {!c.ok && <span className="block text-xs text-muted">{c.hint}</span>}
            </li>
          ))}
          <li>
            {admin && !tableError ? "✅" : "❌"} Run log table
            {(!admin || tableError) && <span className="block text-xs text-muted">Run migration 0012_adaptive_daily.sql in the Supabase SQL Editor.</span>}
          </li>
          <li>
            {newsReady ? "✅" : "❌"} Spanish news tables and timers
            {!newsReady && <span className="block text-xs text-muted">Run migration 0014_news_digest.sql in the Supabase SQL Editor.</span>}
          </li>
        </ul>
        <p className="mt-2 text-xs text-muted">The GitHub secrets (APP_URL and the job secret) can&apos;t be checked from here: a job with no calls at all usually means they&apos;re missing.</p>
      </section>

      {JOBS.map((job) => {
        const health = jobHealth(job, runs, now);
        return (
          <section key={job.id} className="card mt-4 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{job.name}</h2>
              <Badge label={health.state} />
            </div>
            <p className="text-xs text-muted">
              {job.schedule} · {job.where}
            </p>
            <p className="mt-2 text-sm">{health.message}</p>
            <p className="mt-1 text-xs text-muted">
              Last call {when(health.last?.started_at)} · last success {when(health.lastOk?.finished_at)} · problems in 7 days: {health.failures7d}
            </p>
            {job.id === "news" && (
              <p className="mt-1 text-xs">
                <Link href="/news" className="underline">
                  Open the news page
                </Link>{" "}
                · Run now makes a fresh set and sends it; the 7 AM and 9 PM ones still come.
              </p>
            )}
            {admin && <RunNow job={job.id} name={job.name} withDay={job.id === "adaptive-daily"} />}
          </section>
        );
      })}

      {days.length > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="font-semibold">Daily learning job by day (UTC)</h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {days.map((d) => (
              <li key={d.day} className="flex items-center justify-between gap-2 py-1.5">
                <span>{d.day}</span>
                <span className="text-xs text-muted">
                  {d.users} learners · {d.cards_added} cards
                </span>
                <Badge label={d.error ? "error" : d.finished_at ? "ok" : "running"} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card mt-4 p-4">
        <h2 className="font-semibold">Recent calls</h2>
        {runs.length === 0 && <p className="mt-2 text-sm text-muted">Nothing logged yet.</p>}
        <ul className="mt-2 divide-y divide-line">
          {runs.slice(0, 60).map((r) => {
            const status = shownStatus(r, now);
            const job = JOBS.find((j) => j.id === r.job);
            return (
              <li key={r.id} className="py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{job?.name ?? r.job}</span>
                  <Badge label={status} />
                </div>
                <p className="text-xs text-muted">
                  {when(r.started_at)}
                  {r.duration_ms != null && ` · ${seconds(r.duration_ms)}`}
                  {r.http_status ? ` · HTTP ${httpLabel(r.http_status)}` : ""}
                  {r.trigger && ` · ${TRIGGERS[r.trigger] ?? r.trigger}`}
                  {r.run_url && (
                    <>
                      {" · "}
                      <a href={r.run_url} target="_blank" rel="noreferrer" className="underline">
                        GitHub log
                      </a>
                    </>
                  )}
                </p>
                {summaryLine(r.summary) && <p className="text-xs">{summaryLine(r.summary)}</p>}
                {r.error && <p className="mt-0.5 break-words text-xs text-terra">{r.error}</p>}
                {r.summary && (
                  <details className="mt-1 text-xs">
                    <summary className="cursor-pointer text-muted">Full answer</summary>
                    <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-paper p-2">{JSON.stringify(r.summary, null, 2)}</pre>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
