/** Things that change every day: daily quests and the word of the day. Pure functions, picked by date. */

// Relative import with extension so the unit tests (plain Node) can load this file too.
import { TALK_ENABLED } from "./features.ts";

export type QuestStats = {
  xp: number;
  minutes: number;
  lessons: number;
  games: number;
  stories: number;
  reviews: number;
  talks: number;
};

export type Quest = { id: string; emoji: string; title: string; stat: keyof QuestStats; target: number };

export const QUESTS: Quest[] = [
  { id: "xp30", emoji: "⚡", title: "Earn 30 XP", stat: "xp", target: 30 },
  { id: "xp60", emoji: "⚡", title: "Earn 60 XP", stat: "xp", target: 60 },
  { id: "lesson1", emoji: "📚", title: "Finish a lesson", stat: "lessons", target: 1 },
  { id: "lesson2", emoji: "📚", title: "Finish 2 lessons", stat: "lessons", target: 2 },
  { id: "game1", emoji: "🎮", title: "Play a game", stat: "games", target: 1 },
  { id: "game2", emoji: "🎮", title: "Play 2 games", stat: "games", target: 2 },
  { id: "game3", emoji: "🕹️", title: "Play 3 games", stat: "games", target: 3 },
  { id: "story1", emoji: "📖", title: "Read a story", stat: "stories", target: 1 },
  { id: "review1", emoji: "🔁", title: "Do a review", stat: "reviews", target: 1 },
  { id: "talk1", emoji: "💬", title: "Talk with Lola", stat: "talks", target: 1 },
  { id: "min10", emoji: "⏱️", title: "Practise 10 minutes", stat: "minutes", target: 10 },
];

/** Quests that can come up: the Talk quest only while Talk is switched on (see features.ts). */
const ACTIVE_QUESTS = QUESTS.filter((q) => TALK_ENABLED || q.stat !== "talks");

/** A stable number from a day string, so everyone gets the same picks on the same day. */
function seed(day: string): number {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Small seeded random number generator (mulberry32). */
export function seededRandom(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's 3 quests: one "earn XP" quest plus two others, each about something different. */
export function questsFor(day: string): Quest[] {
  const rand = seededRandom(seed(day));
  const xp = ACTIVE_QUESTS.filter((q) => q.stat === "xp");
  const picked: Quest[] = [xp[Math.floor(rand() * xp.length)]];
  const rest = ACTIVE_QUESTS.filter((q) => q.stat !== "xp");
  while (picked.length < 3) {
    const q = rest[Math.floor(rand() * rest.length)];
    if (!picked.some((p) => p.stat === q.stat)) picked.push(q);
  }
  return picked;
}

/** Rows the quests are counted from: today's activity row, finished sessions since local midnight, chats since then. */
export type QuestSources = {
  activity: { xp: number; seconds: number; lessons: number } | null;
  sessionKinds: string[];
  talks: number;
};

/** Quest stats from today's rows. Used by the Home card and, to check a chest claim, by the server. */
export function questStatsFrom({ activity, sessionKinds, talks }: QuestSources): QuestStats {
  const count = (kind: string) => sessionKinds.filter((k) => k === kind).length;
  return {
    xp: activity?.xp ?? 0,
    minutes: Math.floor((activity?.seconds ?? 0) / 60),
    lessons: activity?.lessons ?? 0,
    games: count("game"),
    stories: count("story"),
    reviews: count("review"),
    talks,
  };
}

/** True when every quest of the day is done. */
export function allQuestsDone(quests: Quest[], stats: QuestStats): boolean {
  return quests.every((q) => questProgress(q, stats).done);
}

export function questProgress(q: Quest, stats: QuestStats) {
  const value = Math.min(q.target, Math.max(0, stats[q.stat] ?? 0));
  return { value, done: value >= q.target, pct: Math.round((value / q.target) * 100) };
}

/** The word of the day: one phrase from the given list, the same all day. */
export function wordOfTheDay<T>(day: string, items: T[]): T | null {
  if (items.length === 0) return null;
  return items[seed(`word:${day}`) % items.length];
}
