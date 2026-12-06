/** Achievement badges. Definitions only; awarding happens in src/lib/awards.ts on the server. */

// Relative import with extension so the unit tests (plain Node) can load this file too.
import { TALK_ENABLED } from "./features.ts";

export type Badge = { id: string; emoji: string; title: string; desc: string };

export const BADGES: Badge[] = [
  { id: "first_lesson", emoji: "🌱", title: "First steps", desc: "Finish your first lesson" },
  { id: "lessons_5", emoji: "📚", title: "Bookworm", desc: "Finish 5 lessons" },
  { id: "lessons_25", emoji: "🎓", title: "Scholar", desc: "Finish 25 lessons" },
  { id: "perfect", emoji: "💯", title: "Flawless", desc: "Finish a lesson with no mistakes" },
  { id: "words_10", emoji: "🔤", title: "Ten words", desc: "Learn 10 words" },
  { id: "words_50", emoji: "🧠", title: "Word hoarder", desc: "Learn 50 words" },
  { id: "words_200", emoji: "📔", title: "Walking dictionary", desc: "Learn 200 words" },
  { id: "streak_7", emoji: "🔥", title: "On fire", desc: "7-day streak" },
  { id: "streak_30", emoji: "🌋", title: "Volcano", desc: "30-day streak" },
  { id: "streak_100", emoji: "☄️", title: "Unstoppable", desc: "100-day streak" },
  { id: "first_talk", emoji: "💬", title: "Chatterbox", desc: "Talk with Profe Lola" },
  { id: "first_story", emoji: "📖", title: "Storyteller", desc: "Finish a story" },
  { id: "placement", emoji: "🎯", title: "Show-off", desc: "Take the placement test" },
  { id: "ai_lesson", emoji: "✨", title: "Custom order", desc: "Make a lesson with Lola" },
  { id: "first_game", emoji: "🎮", title: "Player one", desc: "Finish a game" },
  { id: "night_owl", emoji: "🦉", title: "Night owl", desc: "Practise after 10 pm" },
  { id: "early_bird", emoji: "🐦", title: "Early bird", desc: "Practise before 8 am" },
];

export const badgeById = (id: string) => BADGES.find((b) => b.id === id);

/** Badges that belong to a feature that's switched off (see features.ts). */
const HIDDEN_BADGES = TALK_ENABLED ? [] : ["first_talk"];

/** The badges to show in badge grids: hidden ones only appear if the learner already earned them. */
export function shownBadges(earned: ReadonlySet<string>): Badge[] {
  return BADGES.filter((b) => !HIDDEN_BADGES.includes(b.id) || earned.has(b.id));
}

export type BadgeStats = {
  lessonsDone: number;
  wordsLearned: number;
  streak: number;
  perfect: boolean;
  hour: number | null;
};

/** Which stat-based badges the learner qualifies for right now. */
export function qualifyingBadges(s: BadgeStats): string[] {
  const ids: string[] = [];
  if (s.lessonsDone >= 1) ids.push("first_lesson");
  if (s.lessonsDone >= 5) ids.push("lessons_5");
  if (s.lessonsDone >= 25) ids.push("lessons_25");
  if (s.perfect) ids.push("perfect");
  if (s.wordsLearned >= 10) ids.push("words_10");
  if (s.wordsLearned >= 50) ids.push("words_50");
  if (s.wordsLearned >= 200) ids.push("words_200");
  if (s.streak >= 7) ids.push("streak_7");
  if (s.streak >= 30) ids.push("streak_30");
  if (s.streak >= 100) ids.push("streak_100");
  if (s.hour !== null && (s.hour >= 22 || s.hour < 4)) ids.push("night_owl");
  if (s.hour !== null && s.hour >= 4 && s.hour < 8) ids.push("early_bird");
  return ids;
}
