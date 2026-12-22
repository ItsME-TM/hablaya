"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { addDays, localDay } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { supabaseClient } from "@/lib/supabase/lazy";
import {
  accuracy,
  nextSteps,
  reportWeekStart,
  weakestWords,
  weekDays,
  weekTotals,
  type ActivityRow,
  type AttemptRow,
  type NextStep,
  type WeekTotals,
} from "@/lib/weekReport";

/** How many weeks back the report goes. */
const MAX_WEEKS_BACK = 11;
/** Supabase answers with at most 1,000 rows per request; three pages is far more than a normal week. */
const ROWS_PER_REQUEST = 1000;
const MAX_ANSWERS = 3000;

type Report = {
  now: WeekTotals;
  before: WeekTotals;
  days: ReturnType<typeof weekDays>;
  accuracy: number | null;
  newWords: number;
  weakest: { term: string; misses: number; translation: string }[];
  next: NextStep[];
};

/** Local midnight at the start of a YYYY-MM-DD day, as the exact time the database compares with. */
const startOf = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)).toISOString();

async function loadReport(start: string, isThisWeek: boolean): Promise<Report> {
  const supabase = await supabaseClient();
  const end = addDays(start, 7);
  const from = startOf(start);
  const to = startOf(end);

  async function answers(): Promise<AttemptRow[]> {
    const rows: AttemptRow[] = [];
    while (rows.length < MAX_ANSWERS) {
      const { data, error } = await supabase
        .from("attempts")
        .select("target, score")
        .gte("created_at", from)
        .lt("created_at", to)
        .order("created_at")
        .range(rows.length, rows.length + ROWS_PER_REQUEST - 1);
      if (error) throw new Error(error.message);
      rows.push(...((data ?? []) as AttemptRow[]));
      if ((data ?? []).length < ROWS_PER_REQUEST) break;
    }
    return rows;
  }

  const [activity, attempts, sessions, newWords, due] = await Promise.all([
    supabase.from("daily_activity").select("day, xp, seconds, lessons, frozen").gte("day", addDays(start, -7)).lt("day", end),
    answers(),
    supabase.from("sessions").select("kind").gte("started_at", from).lt("started_at", to),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("created_at", from).lt("created_at", to),
    supabase.from("user_words").select("*", { count: "exact", head: true }).lte("next_review", new Date().toISOString()),
  ]);
  const failed = [activity, sessions, newWords, due].find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);

  const rows = (activity.data ?? []) as ActivityRow[];
  const weakest = weakestWords(attempts);
  const { data: meanings } = weakest.length
    ? await supabase.from("user_words").select("term, translation").in("term", weakest.map((w) => w.term))
    : { data: [] };
  const translation = new Map((meanings ?? []).map((w) => [w.term as string, w.translation as string]));
  const now = weekTotals(rows, start);
  const share = accuracy(attempts);
  return {
    now,
    before: weekTotals(rows, addDays(start, -7)),
    days: weekDays(rows, start),
    accuracy: share,
    newWords: newWords.count ?? 0,
    weakest: weakest.map((w) => ({ ...w, translation: translation.get(w.term) ?? "" })),
    next: nextSteps({
      due: due.count ?? 0,
      weak: weakest.length,
      accuracy: share,
      kinds: new Set((sessions.data ?? []).map((s) => s.kind as string)),
      lessons: now.lessons,
      activeDays: now.activeDays,
      isThisWeek,
    }),
  };
}

const dateLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });

/** The weekly report, worked out in the browser so weeks start at the learner's own midnight. */
export function WeekReport() {
  const [weeksBack, setWeeksBack] = useState(0);
  const [today] = useState(localDay);
  const [report, setReport] = useState<Report | "loading" | "failed">("loading");
  const start = reportWeekStart(today, weeksBack);

  useEffect(() => {
    let cancelled = false;
    setReport("loading");
    loadReport(start, weeksBack === 0).then(
      (loaded) => !cancelled && setReport(loaded),
      () => !cancelled && setReport("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [start, weeksBack]);

  const title = weeksBack === 0 ? "This week" : weeksBack === 1 ? "Last week" : `${weeksBack} weeks ago`;
  return (
    <div>
      <nav className="mt-4 flex items-center justify-between" aria-label="Choose a week">
        <WeekButton label="Week before" sign="‹" disabled={weeksBack >= MAX_WEEKS_BACK} onClick={() => setWeeksBack((n) => n + 1)} />
        <p className="text-center">
          <span className="block font-semibold">{title}</span>
          <span className="block text-xs text-muted">
            {dateLabel(start)} to {dateLabel(addDays(start, 6))}
          </span>
        </p>
        <WeekButton label="Week after" sign="›" disabled={weeksBack === 0} onClick={() => setWeeksBack((n) => n - 1)} />
      </nav>

      {report === "loading" ? (
        <div className="mt-4 grid gap-3" aria-busy="true" aria-label="Loading">
          <div className="skeleton h-40" />
          <div className="skeleton h-40" />
        </div>
      ) : report === "failed" ? (
        <p className="card mt-4 p-5 text-center text-muted">The report couldn&apos;t be loaded. Check your connection and try again.</p>
      ) : (
        <ReportBody report={report} today={today} isThisWeek={weeksBack === 0} />
      )}
    </div>
  );
}

function WeekButton({ label, sign, disabled, onClick }: { label: string; sign: string; disabled: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} className="btn-3d h-11 w-11 rounded-full border border-line bg-card text-xl disabled:opacity-30">
      {sign}
    </button>
  );
}

function ReportBody({ report, today, isThisWeek }: { report: Report; today: string; isThisWeek: boolean }) {
  const { now, before } = report;
  const most = Math.max(1, ...report.days.map((d) => d.xp));
  const stats = [
    { label: "XP", value: now.xp, change: now.xp - before.xp },
    { label: "minutes", value: now.minutes, change: now.minutes - before.minutes },
    { label: "active days", value: `${now.activeDays}/7`, change: now.activeDays - before.activeDays },
    { label: "lessons", value: now.lessons, change: now.lessons - before.lessons },
    { label: "new words", value: report.newWords, change: null },
    { label: "right answers", value: report.accuracy === null ? "–" : `${report.accuracy}%`, change: null },
  ];

  return (
    <>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label} className="card p-3">
            <p className="text-xl font-bold tabular-nums">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
            {/* This week isn't over, so comparing it with a whole week would look like a drop. */}
            {!isThisWeek && s.change !== null && (
              <p className={`mt-0.5 text-xs font-semibold ${s.change > 0 ? "text-olive" : "text-muted"}`}>
                {s.change === 0 ? "same as the week before" : `${s.change > 0 ? "+" : "−"}${Math.abs(s.change)} vs the week before`}
              </p>
            )}
          </li>
        ))}
      </ul>

      <section className="card mt-4 p-4">
        <h2 className="font-semibold">XP per day</h2>
        <ul className="mt-3 grid grid-cols-7 gap-2">
          {report.days.map((d) => (
            <li key={d.day} className="flex flex-col items-center">
              <span className="h-4 text-xs tabular-nums text-muted">{d.xp || ""}</span>
              <span className="flex h-24 w-full items-end justify-center border-b border-line">
                {d.xp > 0 && <span className="w-full max-w-6 rounded-t bg-chart" style={{ height: `${Math.max(3, (d.xp / most) * 100)}%` }} />}
              </span>
              <span className={`mt-1 text-xs ${d.day === today ? "font-bold text-terra" : "text-muted"}`}>{d.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {report.weakest.length > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="font-semibold">Weakest words</h2>
          <ul className="mt-2 divide-y divide-line">
            {report.weakest.map((w) => (
              <li key={w.term}>
                <button onClick={() => speak(w.term)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left">
                  <span className="min-w-0">
                    <span className="block font-medium">{w.term} 🔊</span>
                    <span className="block text-xs text-muted">{w.translation}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    missed {w.misses === 1 ? "once" : w.misses === 2 ? "twice" : `${w.misses} times`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5">
        <h2 className="font-semibold">What to practise next</h2>
        <ul className="mt-2 grid gap-3">
          {report.next.map((step) => (
            <li key={step.href}>
              <Link href={step.href} className="more-link card flex items-center gap-3 p-4">
                <span className="text-2xl">{step.emoji}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{step.title}</span>
                  <span className="block text-sm text-muted">{step.why}</span>
                </span>
                <span className="more-arrow text-muted">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
