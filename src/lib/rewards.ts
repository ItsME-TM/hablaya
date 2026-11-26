/**
 * Gems, shop, leagues, XP boost and legendary lessons. Pure values and helpers for server and browser.
 * The real rules (prices, caps, promotion) are enforced in SQL (supabase/migrations/0004_gems_leagues.sql);
 * the numbers here mirror them for display and must be kept in step.
 */
import { addDays } from "./progress.ts";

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
