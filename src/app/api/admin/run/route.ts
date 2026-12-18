import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail, isJobId, jobSecret, manualRunBody, type JobId } from "@/lib/jobRuns";
import { readJson } from "@/lib/validate";
import { POST as runDaily } from "@/app/api/adaptive/daily/route";
import { POST as runReminders } from "@/app/api/reminders/send/route";
import { POST as runNews } from "@/app/api/news/run/route";

export const maxDuration = 60;

const ROUTES: Record<JobId, { path: string; run: (req: Request) => Promise<Response> }> = {
  "adaptive-daily": { path: "/api/adaptive/daily", run: runDaily },
  reminders: { path: "/api/reminders/send", run: runReminders },
  news: { path: "/api/news/run", run: runNews },
};

/**
 * "Run now" on /admin/runs. Only for ADMIN_EMAILS (anyone else gets 404). Calls the job's own route on the
 * server, with the server's secret, exactly as the GitHub workflow does, so the call is logged in job_runs
 * (trigger "admin") and the answer comes back with its HTTP status. The secret never reaches the browser.
 */
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!isAdminEmail(user?.email)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only this site's own pages may start a run.
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const input = await readJson(req);
  const job = input?.job;
  if (!isJobId(job)) return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  const secret = jobSecret(job, process.env);
  if (!secret) {
    const name = job === "reminders" ? "REMINDER_CRON_SECRET" : "ADAPTIVE_CRON_SECRET";
    return NextResponse.json({ job, http_status: 503, ms: 0, body: { error: `${name} isn't set in Vercel.` } });
  }

  const route = ROUTES[job];
  const started = Date.now();
  let status = 500;
  let body: unknown = null;
  try {
    const res = await route.run(
      new Request(new URL(route.path, req.url), {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "X-Run-Trigger": "admin", "Content-Type": "application/json" },
        body: JSON.stringify(manualRunBody(job, input?.body)),
      }),
    );
    status = res.status;
    body = await res.json().catch(() => null);
  } catch (err) {
    body = { error: err instanceof Error ? err.message : "The job crashed." };
  }
  return NextResponse.json({ job, http_status: status, ms: Date.now() - started, body });
}
