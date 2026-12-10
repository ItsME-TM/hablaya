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

/**
 * XP per week for the last `weeks` weeks (Monday to Sunday), oldest first; the last one holds `today`.
 * `start` is that week's Monday.
 */
export function weeklyXp(rows: { day: string; xp: number }[], today: string, weeks: number): { start: string; xp: number }[] {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const thisMonday = addDays(today, -((weekday + 6) % 7));
  const buckets = Array.from({ length: weeks }, (_, i) => ({ start: addDays(thisMonday, (i - weeks + 1) * 7), xp: 0 }));
  for (const row of rows) {
    const bucket = buckets.find((b) => row.day >= b.start && row.day < addDays(b.start, 7));
    if (bucket) bucket.xp += row.xp;
  }
  return buckets;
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

/**
 * What Home last showed, saved on the device so finish screens can predict the streak instantly
 * and celebrations can tell what's new (xp / todayXp / goal are missing in older snapshots).
 */
export type StreakSnapshot = { today: string; streak: number; todayActive: boolean; xp?: number; todayXp?: number; goal?: number };

/** Combines a new snapshot with the saved one without going backwards (a stale cached page can't undo progress). */
export function mergeSnapshot(prev: StreakSnapshot | null, next: StreakSnapshot): StreakSnapshot {
  if (!prev || next.today > prev.today) return next;
  if (next.today < prev.today) return prev;
  const max = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));
  return {
    today: next.today,
    streak: Math.max(prev.streak, next.streak),
    todayActive: prev.todayActive || next.todayActive,
    xp: max(prev.xp, next.xp),
    todayXp: max(prev.todayXp, next.todayXp),
    goal: next.goal ?? prev.goal,
  };
}

export const STREAK_MILESTONE_SET = new Set(STREAK_MILESTONES);

export type Celebration =
  | { kind: "streak"; streak: number; milestone: boolean }
  | { kind: "goal"; goal: number; todayXp: number }
  | { kind: "level"; level: number }
  | { kind: "badge"; id: string }
  | { kind: "mastered"; crowns: number }
  /** Gems from a quest chest, streak goal, monthly challenge or friend quest. */
  | { kind: "reward"; emoji: string; title: string; detail: string; gems: number }
  /** League result at the start of a new week: moved up (1) or down (-1) into `tier`. */
  | { kind: "league"; tier: number; moved: 1 | -1 };

/** What a finish (lesson, review, story, game, placement) changed, from the server's reply. */
export type FinishState = {
  day: string;
  streak: number;
  totalXp: number | null;
  todayXp: number | null;
  goal: number | null;
  badges: string[];
  crowns: number | null;
  prevCrowns: number | null;
};

/**
 * The celebrations to play after a finish, in order: streak, daily goal, level up, badges, mastered lesson.
 * `before` is the device snapshot from before (null on a new device: then only the streak can be told,
 * and only when it just started or there's nothing to compare).
 */
export function celebrationsFor(before: StreakSnapshot | null, after: FinishState): Celebration[] {
  const out: Celebration[] = [];
  const sameDay = before?.today === after.day;
  const wasActiveToday = sameDay && before!.todayActive;
  // Practised for the first time today and the streak is alive: it grew (or started).
  if (after.streak > 0 && !wasActiveToday) {
    out.push({ kind: "streak", streak: after.streak, milestone: STREAK_MILESTONE_SET.has(after.streak) });
  }
  if (before && after.goal && after.todayXp !== null) {
    const was = sameDay ? (before.todayXp ?? null) : 0;
    if (was !== null && was < after.goal && after.todayXp >= after.goal) out.push({ kind: "goal", goal: after.goal, todayXp: after.todayXp });
  }
  if (before?.xp !== undefined && after.totalXp !== null) {
    const level = levelInfo(after.totalXp).level;
    if (level > levelInfo(before.xp).level) out.push({ kind: "level", level });
  }
  for (const id of after.badges) out.push({ kind: "badge", id });
  if (after.crowns === 5 && (after.prevCrowns ?? 0) < 5) out.push({ kind: "mastered", crowns: 5 });
  return out;
}

/** The snapshot after a finish, so the same thing isn't celebrated twice. */
export function snapshotAfter(before: StreakSnapshot | null, after: FinishState): StreakSnapshot {
  return mergeSnapshot(before, {
    today: after.day,
    streak: after.streak,
    todayActive: true,
    xp: after.totalXp ?? undefined,
    todayXp: after.todayXp ?? undefined,
    goal: after.goal ?? undefined,
  });
}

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

/** Counts above this show as "99+" in small chips (the exact number is in the shop, wardrobe and sheets' labels). */
export const COUNT_CAP = 99;

/** A count for a small chip: 0–99 as is, anything bigger as "99+". */
export function countLabel(count: number): string {
  return count > COUNT_CAP ? `${COUNT_CAP}+` : String(count);
}

/** How the learner's pet feels today: it naps until they practise, and celebrates once the daily goal is done. */
export type PetMood = "calm" | "sleepy" | "celebrate";
export function petMood(todayXp: number, dailyGoalXp: number): PetMood {
  if (dailyGoalXp > 0 && todayXp >= dailyGoalXp) return "celebrate";
  if (todayXp <= 0) return "sleepy";
  return "calm";
}
export const PET_MOOD_LINE: Record<PetMood, string> = {
  sleepy: "💤 Napping. A quick lesson will wake it up!",
  calm: "Keep going, it's cheering you on!",
  celebrate: "🎉 Daily goal done: it's celebrating!",
};
