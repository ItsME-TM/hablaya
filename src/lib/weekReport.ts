/** Weekly report: one week of practice next to the week before, the weakest words, and what to do next. Pure functions. */
import { PASS_SCORE } from "./score.ts";
import { addDays } from "./progress.ts";

export type ActivityRow = { day: string; xp: number; seconds: number; lessons: number; frozen: boolean };
export type AttemptRow = { target: string; score: number };
export type ReportWord = { term: string; translation: string };

/** Monday of the week `day` is in, moved by whole weeks. */
export function reportWeekStart(day: string, weeksBack = 0): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7) - weeksBack * 7);
}

export type WeekTotals = { xp: number; minutes: number; lessons: number; activeDays: number };

export function weekTotals(rows: ActivityRow[], start: string): WeekTotals {
  const end = addDays(start, 7);
  const week = rows.filter((r) => r.day >= start && r.day < end && !r.frozen);
  const sum = (key: "xp" | "seconds" | "lessons") => week.reduce((total, r) => total + r[key], 0);
  return { xp: sum("xp"), minutes: Math.round(sum("seconds") / 60), lessons: sum("lessons"), activeDays: week.length };
}

/** XP per day, Monday to Sunday. */
export function weekDays(rows: ActivityRow[], start: string): { day: string; label: string; xp: number }[] {
  const xp = new Map(rows.map((r) => [r.day, r.xp]));
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => {
    const day = addDays(start, i);
    return { day, label, xp: xp.get(day) ?? 0 };
  });
}

/** Share of right answers in %, or null with no answers. */
export function accuracy(attempts: AttemptRow[]): number | null {
  if (attempts.length === 0) return null;
  return Math.round((attempts.filter((a) => a.score >= PASS_SCORE).length / attempts.length) * 100);
}

export type WeakWord = { term: string; misses: number };

/** The phrases missed most that week. */
export function weakestWords(attempts: AttemptRow[], count = 5): WeakWord[] {
  const misses = new Map<string, number>();
  for (const a of attempts) if (a.score < PASS_SCORE) misses.set(a.target, (misses.get(a.target) ?? 0) + 1);
  return [...misses]
    .map(([term, n]) => ({ term, misses: n }))
    .sort((a, b) => b.misses - a.misses || a.term.localeCompare(b.term, "es"))
    .slice(0, count);
}

export type NextStep = { emoji: string; title: string; why: string; href: string };

/** Up to 3 things worth doing next, most useful first. `kinds` = kinds of session finished that week. */
export function nextSteps(facts: { due: number; weak: number; accuracy: number | null; kinds: ReadonlySet<string>; lessons: number; activeDays: number; isThisWeek: boolean }): NextStep[] {
  const when = facts.isThisWeek ? "this week" : "that week";
  const steps: (NextStep | false)[] = [
    facts.due > 0 && { emoji: "🔁", title: "Do a review", why: `${facts.due} word${facts.due === 1 ? " is" : "s are"} due now.`, href: "/review" },
    facts.weak > 0 && { emoji: "🩹", title: "Practise mistakes", why: "Go over the words you missed.", href: "/review/mistakes" },
    facts.lessons === 0 && (facts.accuracy ?? 100) >= PASS_SCORE && { emoji: "📚", title: "Learn something new", why: `No new lesson ${when}.`, href: "/learn" },
    !facts.kinds.has("story") && { emoji: "📖", title: "Read a story", why: `You didn't read one ${when}.`, href: "/stories" },
    !facts.kinds.has("game") && { emoji: "🎮", title: "Play a game", why: "A quick way to keep words fresh.", href: "/games" },
    { emoji: "📚", title: "Keep going on the path", why: facts.activeDays >= 5 ? "You're in a great rhythm." : "A little every day works best.", href: "/learn" },
  ];
  const seen = new Set<string>();
  return steps.filter((s): s is NextStep => !!s && !seen.has(s.href) && !!seen.add(s.href)).slice(0, 3);
}
