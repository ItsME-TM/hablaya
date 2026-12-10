"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseClient } from "@/lib/supabase/lazy";
import { STREAK_MILESTONES, addMonths, countLabel, longestStreak, monthGrid } from "@/lib/progress";
import { BADGES } from "@/lib/badges";
import { haptic } from "@/lib/haptics";
import { Sheet } from "@/components/Sheet";
import { StreakGoalPanel, StreakRepair } from "@/components/StreakTools";
import type { StreakGoal } from "@/lib/rewards";

export type ActivityDay = { day: string; xp: number; seconds: number; frozen: boolean };

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const SWIPE_PX = 50;

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The 🔥 chip on Home. Tapping it opens the streak panel: current / longest streak, freezes, the next
 * milestone and a month calendar (‹ › or swipe to change month, tap a day for what you did).
 * Home passes the last ~120 days so it opens instantly; the full history loads when it opens.
 */
export function StreakSheet({
  streak,
  todayActive,
  freezes,
  today,
  rows: initial,
  goal = null,
  goalsReady = false,
  gems = null,
}: {
  streak: number;
  todayActive: boolean;
  freezes: number;
  today: string;
  rows: ActivityDay[];
  /** The streak goal (migration 0005); `goalsReady` = that migration is in. */
  goal?: StreakGoal | null;
  goalsReady?: boolean;
  /** Gem balance for streak repair, or null when the shop isn't set up. */
  gems?: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(initial);
  const loaded = useRef(false);
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [picked, setPicked] = useState(today);
  const touchX = useRef<number | null>(null);

  // Fresh data from Home (after a refresh): use it, and load the full history again next time.
  useEffect(() => {
    setRows(initial);
    loaded.current = false;
  }, [initial]);

  // Full history (own rows only, by row-level security), once per visit.
  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    supabaseClient().then((supabase) =>
      supabase
        .from("daily_activity")
        .select("day, xp, seconds, frozen")
        .order("day")
        .then(({ data }) => data && setRows(data as ActivityDay[])),
    );
  }, [open]);

  const byDay = useMemo(() => new Map(rows.map((r) => [r.day, r])), [rows]);
  const longest = useMemo(() => Math.max(streak, longestStreak(rows.map((r) => r.day))), [rows, streak]);
  const practised = rows.filter((r) => !r.frozen).length;
  const firstMonth = rows.reduce((m, r) => (r.day.slice(0, 7) < m ? r.day.slice(0, 7) : m), thisMonth);
  const next = STREAK_MILESTONES.find((m) => m > streak);
  const nextBadge = next ? BADGES.find((b) => b.id === `streak_${next}`) : undefined;

  const cells = monthGrid(month);
  const inMonth = rows.filter((r) => r.day.startsWith(month));
  const monthDays = inMonth.filter((r) => !r.frozen).length;
  const monthXp = inMonth.reduce((s, r) => s + r.xp, 0);
  const pickedRow = byDay.get(picked);

  function show() {
    setMonth(thisMonth);
    setPicked(today);
    setOpen(true);
  }

  function go(n: number) {
    const to = addMonths(month, n);
    if (to < firstMonth || to > thisMonth) return;
    haptic("select");
    setMonth(to);
  }

  const state = (day: string | null) => {
    const r = day ? byDay.get(day) : undefined;
    return r ? (r.frozen ? "frozen" : "active") : "none";
  };

  return (
    <>
      <button
        onClick={show}
        aria-label={`${streak}-day streak. Open streak calendar`}
        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold leading-none sm:text-sm bg-saffron/20"
      >
        <span aria-hidden>🔥</span>
        {countLabel(streak)}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Streak">
        <div className="mt-2 flex items-center gap-4">
          <span className={`text-6xl ${todayActive ? "anim-pop" : "opacity-60 grayscale"}`}>🔥</span>
          <div>
            <p className="text-4xl font-bold leading-none">{streak}</p>
            <p className="font-semibold">day streak</p>
            <p className="text-sm text-muted">
              {todayActive ? "You practised today ✓" : streak > 0 ? "Practise today to keep it going!" : "Do a lesson to start one"}
            </p>
          </div>
        </div>

        <ul className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
          <li className="rounded-2xl bg-line/60 p-2.5">
            <p className="text-lg font-bold">🏆 {longest}</p>
            <p className="text-xs text-muted">longest</p>
          </li>
          <li className="rounded-2xl bg-line/60 p-2.5">
            <p className="text-lg font-bold">📅 {practised}</p>
            <p className="text-xs text-muted">days practised</p>
          </li>
          <li className="rounded-2xl bg-line/60 p-2.5">
            <p className="text-lg font-bold">❄️ {countLabel(freezes)}</p>
            <p className="text-xs text-muted">freeze{freezes === 1 ? "" : "s"}</p>
          </li>
        </ul>

        {goalsReady && <StreakRepair days={initial.map((r) => r.day)} freezes={freezes} gems={gems} className="mt-4" />}
        {goalsReady && <StreakGoalPanel goal={goal} streak={streak} />}

        {next && (
          <div className="mt-4">
            <div className="flex justify-between text-sm">
              <span className="font-semibold">Next: {next}-day streak</span>
              <span className="text-muted">
                {nextBadge ? `${nextBadge.emoji} ${nextBadge.title}` : ""} · {next - streak} to go
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-saffron transition-all duration-700" style={{ width: `${(streak / next) * 100}%` }} />
            </div>
          </div>
        )}

        {/* Calendar */}
        <section
          className="mt-5 rounded-2xl border border-line p-3"
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
          }}
        >
          <div className="flex items-center justify-between">
            <button
              onClick={() => go(-1)}
              disabled={month <= firstMonth}
              aria-label="Previous month"
              className="rounded-full px-3 py-1 text-xl font-bold disabled:opacity-25"
            >
              ‹
            </button>
            <p className="font-semibold">{monthName(month)}</p>
            <button
              onClick={() => go(1)}
              disabled={month >= thisMonth}
              aria-label="Next month"
              className="rounded-full px-3 py-1 text-xl font-bold disabled:opacity-25"
            >
              ›
            </button>
          </div>

          <div className="mt-2 grid grid-cols-7 text-center text-xs font-semibold text-muted">
            {WEEKDAYS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div key={month} className="anim-card-in mt-1 grid grid-cols-7 gap-y-1.5">
            {cells.map((day, i) => {
              if (!day) return <span key={`b${i}`} />;
              const s = state(day);
              const col = i % 7;
              // Consecutive days in the same week join into one band, like a chain.
              const joinLeft = s !== "none" && col > 0 && state(cells[i - 1]) !== "none";
              const joinRight = s !== "none" && col < 6 && state(cells[i + 1] ?? null) !== "none";
              const future = day > today;
              return (
                <button
                  key={day}
                  disabled={future}
                  onClick={() => {
                    haptic("select");
                    setPicked(day);
                  }}
                  aria-label={`${dayName(day)}: ${s === "active" ? "practised" : s === "frozen" ? "streak freeze" : "no practice"}`}
                  className={`relative flex h-9 items-center justify-center text-sm tabular-nums ${
                    s === "active" ? "bg-saffron/35 font-bold" : s === "frozen" ? "bg-sky/20 font-bold" : ""
                  } ${joinLeft ? "rounded-l-none" : "rounded-l-full"} ${joinRight ? "rounded-r-none" : "rounded-r-full"} ${
                    future ? "text-muted/50" : ""
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${day === today ? "ring-2 ring-terra" : ""} ${
                      day === picked ? "bg-terra text-white" : ""
                    }`}
                  >
                    {s === "frozen" && day !== picked ? "❄️" : Number(day.slice(8))}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 rounded-xl bg-line/50 px-3 py-2 text-sm">
            <span className="font-semibold">{picked === today ? "Today" : dayName(picked)}</span>
            <span className="text-muted">
              {" · "}
              {pickedRow
                ? pickedRow.frozen
                  ? "❄️ a streak freeze kept your streak"
                  : `🔥 ${pickedRow.xp} XP${pickedRow.seconds > 0 ? ` · ${Math.max(1, Math.round(pickedRow.seconds / 60))} min` : ""}`
                : picked === today
                  ? "nothing yet"
                  : "no practice"}
            </span>
          </p>
          <p className="mt-2 text-center text-xs text-muted">
            {monthDays} day{monthDays === 1 ? "" : "s"} practised · {monthXp} XP this month
          </p>
        </section>

        <p className="mt-4 text-xs text-muted">
          ❄️ A streak freeze saves your streak if you miss one day; it&apos;s used automatically. You earn one with every streak badge.
        </p>
      </Sheet>
    </>
  );
}
