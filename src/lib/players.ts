/**
 * The rank board and public profiles (migration 0015). Types and pure helpers for server and browser; the database
 * functions decide what other learners can see. No "@/" imports, so the unit tests (plain Node) can load this file.
 */
import { COSMETICS, SLOT_TABS, cosmeticById, type AvatarLook, type CosmeticItem } from "./avatar.ts";

export type BoardId = "xp" | "week" | "collection";
export const BOARDS: { id: BoardId; label: string; emoji: string; blurb: string }[] = [
  { id: "xp", label: "All time", emoji: "⚡", blurb: "Total XP since joining." },
  { id: "week", label: "This week", emoji: "🔥", blurb: "XP earned since Monday." },
  { id: "collection", label: "Collection", emoji: "💎", blurb: "Gems' worth of heroes, gear and effects." },
];
export const RANKS_PAGE_SIZE = 50;

/** One row of rank_board(). */
export type RankRow = {
  place: number;
  player_id: string;
  name: string;
  look: unknown;
  xp: number;
  week_xp: number;
  items: number;
  items_value: number;
  streak: number;
  newest_item: string | null;
  is_me: boolean;
  total: number;
};

/** What public_profile() returns. */
export type PublicProfile = {
  name: string;
  is_me: boolean;
  is_friend: boolean;
  /** Hides from the rank board; only friends can open the page (missing before migration 0016). */
  hidden?: boolean;
  /** "YYYY-MM" */
  joined: string;
  xp: number;
  week_xp: number;
  rank: number;
  total: number;
  streak: number;
  longest_streak: number;
  lessons: number;
  words: number;
  crowns: number;
  legendary: number;
  league_tier: number | null;
  look: unknown;
  badges: string[];
  /** Newest first; bought_on is "YYYY-MM-DD". */
  items: { id: string; bought_on: string }[];
};

export const boardFrom = (value: unknown): BoardId => BOARDS.find((b) => b.id === value)?.id ?? "xp";

/** A page number from the address bar: a whole number from 1, else 1. */
export function pageFrom(value: unknown): number {
  const page = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, page);
}

/** The number a board ranks by, as shown on the right of a row. */
export function boardScore(row: Pick<RankRow, "xp" | "week_xp" | "items_value">, board: BoardId): string {
  if (board === "week") return `${row.week_xp.toLocaleString("en")} XP`;
  if (board === "collection") return `💎 ${row.items_value.toLocaleString("en")}`;
  return `${row.xp.toLocaleString("en")} XP`;
}

export const medal = (place: number): string => ["🥇", "🥈", "🥉"][place - 1] ?? `${place}`;

export type OwnedPiece = { item: CosmeticItem; boughtOn: string };

/** Bought pieces the app still knows, in the order given (newest first). */
export function ownedPieces(items: PublicProfile["items"]): OwnedPiece[] {
  return items.flatMap(({ id, bought_on }) => {
    const item = cosmeticById(id);
    return item ? [{ item, boughtOn: bought_on }] : [];
  });
}

/** The models to show off: the one they use now first (free ones too), then every hero they bought, newest first. */
export function modelsOf(look: AvatarLook, pieces: OwnedPiece[]): CosmeticItem[] {
  const heroes = [cosmeticById(look.hero), ...pieces.map((piece) => piece.item)].filter((item): item is CosmeticItem => item?.slot === "hero");
  return [...new Map(heroes.map((hero) => [hero.id, hero])).values()];
}

/** Bought gear, colours, effects... for the collection grid, in wardrobe order, priciest first. Heroes have their own shelf. */
export function gearOf(pieces: OwnedPiece[]): CosmeticItem[] {
  const order = SLOT_TABS.map((tab) => tab.slot);
  return pieces
    .map((piece) => piece.item)
    .filter((item) => item.slot !== "hero")
    .sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot) || b.price - a.price);
}

export const collectionValue = (pieces: OwnedPiece[]) => pieces.reduce((sum, piece) => sum + piece.item.price, 0);
/** How many pieces can be bought in all. */
export const PIECES_FOR_SALE = COSMETICS.filter((item) => item.price > 0).length;

/** "today", "yesterday", "5 days ago", then a date like "3 Nov 2026". */
export function boughtLabel(day: string, today: string): string {
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 864e5);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
