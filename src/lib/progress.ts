/** XP, levels, streaks and hearts. Pure functions, used by both server and browser. */

export const XP = {
  correct: 10,
  tried: 2,
  lessonBonus: 20,
  perfectBonus: 10,
  reviewBonus: 10,
  storyBonus: 15,
  placementBonus: 10,
  talkTurn: 5,
  gameBonus: 5,
};

export const DAILY_GOALS = [
  { xp: 20, label: "Casual" },
  { xp: 30, label: "Regular" },
  { xp: 50, label: "Serious" },
  { xp: 80, label: "Intense" },
];

/** Level n starts at 25·n·(n−1) XP: 0, 50, 150, 300, 500… */
export function levelInfo(xp: number) {
  let level = 1;
  while (25 * (level + 1) * level <= xp) level++;
  const start = 25 * level * (level - 1);
  const end = 25 * (level + 1) * level;
  return { level, into: xp - start, needed: end - start, pct: Math.round(((xp - start) / (end - start)) * 100) };
}

/* ---------- Days ---------- */

/** The learner's local calendar day as YYYY-MM-DD (call in the browser). */
export function localDay(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, n: number): string {
  const t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) + n * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * The server doesn't know the learner's timezone, so "today" is the later of the UTC date
 * and the newest day the browser has recorded.
 */
export function todayRef(days: string[]): string {
  const utc = new Date().toISOString().slice(0, 10);
  const latest = days.reduce((a, b) => (b > a ? b : a), "");
  return latest > utc ? latest : utc;
}

/** Consecutive active (or frozen) days ending today, or yesterday if today is still empty. */
export function streakFrom(days: string[], today = todayRef(days)): number {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export type DayState = "active" | "frozen" | "none";

/** The last 7 days ending today, for the streak strip. */
export function lastWeek(rows: { day: string; frozen: boolean }[], today: string) {
  const map = new Map(rows.map((r) => [r.day, r.frozen ? "frozen" : "active"] as const));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    return { day, label: "SMTWTFS"[dow], state: (map.get(day) ?? "none") as DayState, isToday: day === today };
  });
}

export const STREAK_MILESTONES = [7, 30, 100];

/** Longest run of consecutive active (or frozen) days ever. */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  sorted.forEach((d, i) => {
    run = i > 0 && addDays(sorted[i - 1], 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** "YYYY-MM" plus n months. */
export function addMonths(month: string, n: number): string {
  const total = +month.slice(0, 4) * 12 + (+month.slice(5, 7) - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Calendar cells for a month ("YYYY-MM"), Sunday first: null for the blanks before day 1, then each day. */
export function monthGrid(month: string): (string | null)[] {
  const first = new Date(`${month}-01T00:00:00Z`);
  const blanks = first.getUTCDay();
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
}

/** What Home last showed, saved on the device so finish screens can predict the streak instantly. */
export type StreakSnapshot = { today: string; streak: number; todayActive: boolean };

/**
 * The streak after practising on `day`, from the last Home snapshot.
 * Returns null when the snapshot is too old to tell (the server's answer replaces it anyway).
 */
export function predictStreak(snap: StreakSnapshot | null, day: string): number | null {
  if (!snap) return null;
  if (snap.today === day) return snap.todayActive ? snap.streak : snap.streak + 1;
  if (snap.today === addDays(day, -1)) return snap.todayActive ? snap.streak + 1 : 1;
  return null;
}

/* ---------- Hearts ---------- */

export const MAX_HEARTS = 5;
export const HEART_REGEN_MIN = 30;
const REGEN_MS = HEART_REGEN_MIN * 60_000;

/** Hearts refill one every 30 minutes. Returns the current count and when the next one arrives. */
export function currentHearts(hearts: number, heartsAt: string | Date, now = Date.now()) {
  if (hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, heartsAt: new Date(now).toISOString(), nextAt: null as number | null };
  const at = new Date(heartsAt).getTime();
  const gained = Math.floor((now - at) / REGEN_MS);
  const h = Math.min(MAX_HEARTS, hearts + gained);
  if (h >= MAX_HEARTS) return { hearts: MAX_HEARTS, heartsAt: new Date(now).toISOString(), nextAt: null };
  const base = at + gained * REGEN_MS;
  return { hearts: h, heartsAt: new Date(base).toISOString(), nextAt: base + REGEN_MS };
}
// Changing hearts happens in the database (change_hearts() in 0003_atomic.sql), using the same refill rule.
