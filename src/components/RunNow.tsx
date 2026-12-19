"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SwapText } from "@/components/Motion";

type Call = { n: number; http_status: number; ms: number; body: unknown };

const MAX_CALLS = 40;

/**
 * Admin "Run now" for one automated job. Calls /api/admin/run, which runs the job on the server with its
 * secret. The daily job works in parts, so this keeps calling while the job says there's more, the same way
 * the GitHub workflow does, and shows each call's HTTP status, time and answer as it happens.
 */
export function RunNow({ job, name, withDay = false }: { job: string; name: string; withDay?: boolean }) {
  const router = useRouter();
  const [day, setDay] = useState("");
  const [calls, setCalls] = useState<Call[]>([]);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // Only finished days can be run: today (UTC) isn't over yet.
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  async function run() {
    if (running) return;
    setRunning(true);
    setCalls([]);
    setNote(null);
    let cursor = "";
    try {
      for (let n = 1; n <= MAX_CALLS; n++) {
        const body: Record<string, string> = {};
        if (day) body.day = day;
        if (cursor) body.cursor = cursor;
        const res = await fetch("/api/admin/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ job, body }),
        });
        const data = (await res.json().catch(() => null)) as { http_status?: number; ms?: number; body?: unknown } | null;
        if (!res.ok || !data) {
          setCalls((c) => [...c, { n, http_status: res.status, ms: 0, body: data ?? { error: "No answer" } }]);
          break;
        }
        const call = { n, http_status: data.http_status ?? 0, ms: data.ms ?? 0, body: data.body };
        setCalls((c) => [...c, call]);
        const answer = (data.body ?? {}) as { more?: boolean; cursor?: string | null };
        if (!withDay || call.http_status >= 400 || answer.more !== true) break;
        cursor = typeof answer.cursor === "string" ? answer.cursor : "";
        if (day && !cursor) break; // a day asked for by hand is done; don't run on into other days
        if (n === MAX_CALLS) setNote(`Stopped after ${MAX_CALLS} calls; the next run carries on.`);
      }
    } catch (err) {
      setNote(err instanceof Error ? `Couldn't reach the app: ${err.message}` : "Couldn't reach the app.");
    } finally {
      setRunning(false);
      router.refresh();
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {withDay && (
          <label className="text-xs text-muted">
            Day (UTC, optional){" "}
            <input
              type="date"
              value={day}
              max={yesterday}
              onChange={(e) => setDay(e.target.value)}
              disabled={running}
              className="ml-1 rounded-lg border border-line bg-paper px-2 py-1 text-sm text-ink"
            />
          </label>
        )}
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-paper disabled:opacity-60"
          aria-label={`Run ${name} now`}
        >
          <SwapText text={running ? "Running…" : "Run now"} />
        </button>
      </div>
      {withDay && !day && <p className="mt-1 text-xs text-muted">Empty day: every day not done yet (up to 7), then the cleanup. A day must be before today in UTC.</p>}
      {calls.length > 0 && (
        <ol className="mt-2 space-y-2" aria-live="polite">
          {calls.map((c) => (
            <li key={c.n} className="rounded-lg bg-paper p-2 text-xs">
              <p className="font-semibold">
                Call {c.n}: <span className={c.http_status >= 400 || c.http_status === 0 ? "text-terra" : "text-olive"}>HTTP {c.http_status || "none"}</span>
                {c.ms > 0 && <span className="font-normal text-muted"> · {(c.ms / 1000).toFixed(1)} s</span>}
              </p>
              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(c.body, null, 2)}</pre>
            </li>
          ))}
        </ol>
      )}
      {note && <p className="mt-2 text-xs text-terra">{note}</p>}
    </div>
  );
}
