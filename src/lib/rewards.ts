/**
 * Gems, shop, leagues, XP boost and legendary lessons. Pure values and helpers for server and browser.
 * The real rules (prices, caps, promotion) are enforced in SQL (supabase/migrations/0004_gems_leagues.sql);
 * the numbers here mirror them for display and must be kept in step.
 */
import { addDays, streakFrom } from "./progress.ts";

/** Gems for finishing things (given by api/progress through wallet_reward, max 50 per call). */
export const GEMS = {
  lesson: 5,
  perfectLesson: 5,
  story: 5,
  review: 3,
  game: 2,
  legendary: 20,
  leaguePromotion: 20,
};

/** XP counts double while a boost is running. */
export const XP_BOOST_MULTIPLIER = 2;
/** A perfect lesson starts (or extends) a short boost. */
export const PERFECT_BOOST_MINUTES = 10;
/** The shop boost (mirrors buy_item). */
export const SHOP_BOOST_MINUTES = 15;

export type ShopItemId = "streak_freeze" | "heart_refill" | "xp_boost";
export type ShopItem = { id: ShopItemId; emoji: string; title: string; desc: string; price: number };

/** Mirrors the prices in buy_item(). */
export const SHOP_ITEMS: ShopItem[] = [
  { id: "streak_freeze", emoji: "❄️", title: "Streak freeze", desc: "Keeps your streak safe for one missed day. Hold up to 2.", price: 50 },
  { id: "heart_refill", emoji: "❤️", title: "Heart refill", desc: "Back to 5 hearts right now.", price: 40 },
  { id: "xp_boost", emoji: "⚡", title: "Double XP", desc: `Every XP counts twice for ${SHOP_BOOST_MINUTES} minutes.`, price: 60 },
];
export const MAX_STREAK_FREEZES = 2;

export function shopItem(id: ShopItemId): ShopItem {
  const item = SHOP_ITEMS.find((i) => i.id === id);
  if (!item) throw new Error(`Unknown shop item ${id}`);
  return item;
}

/* ---------- XP boost ---------- */

export function boostActive(until: string | null | undefined, now = Date.now()): boolean {
  if (!until) return false;
  return new Date(until).getTime() > now;
}

export function xpMultiplier(until: string | null | undefined, now = Date.now()): number {
  return boostActive(until, now) ? XP_BOOST_MULTIPLIER : 1;
}

/** Whole minutes left on a boost (0 when none), rounded up so "1 min" shows until it ends. */
export function boostMinutesLeft(until: string | null | undefined, now = Date.now()): number {
  if (!boostActive(until, now)) return 0;
  return Math.ceil((new Date(until as string).getTime() - now) / 60_000);
}

/* ---------- Leagues ---------- */

export type LeagueTier = { name: string; emoji: string; color: string };

/** Tier 1..7 (index + 1). Mirrors max_tier in league_add_xp(). */
export const LEAGUE_TIERS: LeagueTier[] = [
  { name: "Bronze", emoji: "🥉", color: "#c58a5a" },
  { name: "Silver", emoji: "🥈", color: "#9aa6b8" },
  { name: "Gold", emoji: "🥇", color: "var(--color-saffron)" },
  { name: "Jade", emoji: "🟢", color: "var(--color-olive)" },
  { name: "Ruby", emoji: "🔴", color: "var(--color-terra)" },
  { name: "Sapphire", emoji: "🔷", color: "var(--color-sky)" },
  { name: "Diamond", emoji: "💎", color: "var(--color-lavender)" },
];
/** How many move up (top) and down (bottom) each week. */
export const LEAGUE_MOVE_COUNT = 3;
/** Smaller groups never demote anyone. */
export const LEAGUE_MIN_GROUP_FOR_DEMOTION = 6;

export function leagueTier(tier: number): LeagueTier {
  const index = Math.min(Math.max(tier, 1), LEAGUE_TIERS.length) - 1;
  return LEAGUE_TIERS[index];
}

export type LeagueZone = "promote" | "stay" | "demote";

/** Where a place in a group of `size` ends up at the end of the week (mirrors league_add_xp). */
export function leagueZone(place: number, size: number, tier: number): LeagueZone {
  if (place <= LEAGUE_MOVE_COUNT && tier < LEAGUE_TIERS.length) return "promote";
  const canDemote = size >= LEAGUE_MIN_GROUP_FOR_DEMOTION && tier > 1;
  if (canDemote && place > size - LEAGUE_MOVE_COUNT) return "demote";
  return "stay";
}

/** Monday of the week that holds `day` (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const daysSinceMonday = (weekday + 6) % 7;
  return addDays(day, -daysSinceMonday);
}

/** Days left in the league week, counting today (Monday = 7, Sunday = 1). */
export function leagueDaysLeft(today: string): number {
  const monday = weekStart(today);
  const nextMonday = addDays(monday, 7);
  const msPerDay = 864e5;
  return Math.round((Date.parse(`${nextMonday}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / msPerDay);
}

/* ---------- Legendary ---------- */

/** Crowns needed before a lesson can be taken as legendary. */
export const LEGENDARY_CROWNS = 5;
/** Lives in a legendary run: the run fails on the last one lost. */
export const LEGENDARY_LIVES = 3;
/** Most misses a passed run can have (checked by the server). */
export const LEGENDARY_MAX_MISSES = LEGENDARY_LIVES - 1;
export const LEGENDARY_XP_BONUS = 40;

/* ---------- Quest chest (mirrors record_quest_chest in 0005) ---------- */

/** Gems in the chest for finishing all three daily quests. */
export const QUEST_CHEST_GEMS = 15;

/* ---------- Streak repair (mirrors repair_streak in 0005) ---------- */

export const STREAK_REPAIR_GEMS = 100;
/** A streak can be repaired when it broke at most this many days ago. */
export const MAX_REPAIR_MISSED_DAYS = 2;
/** Shorter streaks aren't worth repairing. */
export const MIN_REPAIR_STREAK = 2;

export type StreakRepair = { lost: number; missedDays: number };

/**
 * A streak that broke recently enough to repair: the last active (or frozen) day before `today` was 2–3 days
 * ago and ended a streak of 2+. Null when the streak is fine, too old, or a streak freeze will cover it
 * (exactly one missed day with a freeze in hand: it's used automatically on the next practice).
 */
export function repairableStreak(days: string[], today: string, freezes = 0): StreakRepair | null {
  const before = days.filter((d) => d < today).sort();
  const lastActive = before[before.length - 1];
  if (!lastActive) return null;
  let missedDays = 0;
  while (addDays(lastActive, missedDays + 1) < today) missedDays++;
  if (missedDays < 1 || missedDays > MAX_REPAIR_MISSED_DAYS) return null;
  if (missedDays === 1 && freezes > 0 && !days.includes(today)) return null;
  const lost = streakFrom(before, lastActive);
  if (lost < MIN_REPAIR_STREAK) return null;
  return { lost, missedDays };
}

/* ---------- Streak goal (mirrors set_streak_goal / claim_streak_goal in 0005) ---------- */

export const STREAK_GOALS = [
  { days: 7, gems: 20 },
  { days: 14, gems: 50 },
  { days: 30, gems: 120 },
];

export type StreakGoal = { days: number; start_streak: number; target: number; reward: number; claimed: boolean };
export type StreakGoalState = "none" | "active" | "reached" | "failed" | "claimed";

export function streakGoalState(goal: StreakGoal | null, streak: number): StreakGoalState {
  if (!goal) return "none";
  if (goal.claimed) return "claimed";
  if (streak >= goal.target) return "reached";
  // The streak broke after the goal was set: it can't be reached any more.
  if (streak < goal.start_streak) return "failed";
  return "active";
}

/* ---------- Monthly challenge (mirrors claim_monthly_challenge in 0005) ---------- */

export const MONTHLY_XP_GOAL = 1000;
export const MONTHLY_GEMS = 30;

/** "YYYY-MM" of a day. */
export const monthKey = (day: string) => day.slice(0, 7);
export const monthlyBadgeId = (month: string) => `monthly:${month}`;
export const isMonthlyBadge = (badge: string) => badge.startsWith("monthly:");

/** XP earned in the month that holds `day`. */
export function monthXp(rows: { day: string; xp: number }[], day: string): number {
  const month = monthKey(day);
  return rows.filter((r) => r.day.startsWith(month)).reduce((sum, r) => sum + r.xp, 0);
}

/** "November 2026" for a "YYYY-MM". */
export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}

/* ---------- Friends (mirrors claim_friend_quest in 0005) ---------- */

export const FRIEND_QUEST_XP = 500;
export const FRIEND_QUEST_GEMS = 20;
