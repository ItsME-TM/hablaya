/**
 * Friend duels: both players answer the same questions for 60 seconds. The database only stores a seed and how many
 * lessons to use (migration 0016); each browser builds the same questions from them. Pure functions.
 */
import { LESSONS } from "../data/lessons.ts";
import { seededRandom } from "./daily.ts";
import type { GameInfo, GameItem } from "./games.ts";

/** One row of my_duels(). `their_score` stays null until you have played. */
export type Duel = {
  id: string;
  friend_id: string;
  friend_name: string;
  seed: number;
  lessons: number;
  my_score: number | null;
  their_score: number | null;
  they_played: boolean;
  is_open: boolean;
  created_at: string;
};

/** Not in GAMES: it needs a friend, so it isn't on the games list. */
export const DUEL_GAME: GameInfo = {
  id: "duel",
  emoji: "⚔️",
  title: "Friend duel",
  blurb: "The same 60 seconds for both of you. The higher score wins.",
  skill: "Reading",
  color: "var(--color-lavender)",
  seconds: 60,
  howTo:
    "Tap the English meaning. You and your friend get exactly the same questions. 3 in a row = 2× points, 6 = 3×, 9 = 4×. A miss costs 3 seconds. You get one try, and leaving early counts.",
  keys: "1–4 to answer",
};

/** Even two beginners get at least this many lessons' phrases. */
const MIN_LESSONS = 6;
const OPTIONS = 4;

export type DuelRound = { item: GameItem; options: string[] };

function seededShuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The questions of a duel by number: the same for the same seed and lessons, with no phrase twice until all came up. */
export function duelRounds(seed: number, lessons: number): (index: number) => DuelRound {
  const phrases = LESSONS.slice(0, Math.max(MIN_LESSONS, lessons)).flatMap((lesson) => lesson.items);
  const pool = [...new Map(phrases.map(({ es, en }) => [es, { es, en }])).values()];
  const order = seededShuffle(pool, seededRandom(seed));
  const meanings = [...new Set(pool.map((item) => item.en))];
  return (index) => {
    const item = order[index % order.length];
    const random = seededRandom(seed + index + 1);
    const wrong = seededShuffle(meanings.filter((en) => en !== item.en), random).slice(0, OPTIONS - 1);
    return { item, options: seededShuffle([item.en, ...wrong], random) };
  };
}

export type DuelStatus = "your-turn" | "waiting" | "won" | "lost" | "tie" | "expired";

export function duelStatus(duel: Pick<Duel, "my_score" | "their_score" | "is_open">): DuelStatus {
  if (duel.my_score !== null && duel.their_score !== null) {
    if (duel.my_score === duel.their_score) return "tie";
    return duel.my_score > duel.their_score ? "won" : "lost";
  }
  if (!duel.is_open) return "expired";
  return duel.my_score === null ? "your-turn" : "waiting";
}
