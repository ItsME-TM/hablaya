/** Games: the list, the word pool and round builders. Pure functions, used by server and browser. */

// Relative imports with extensions so the unit tests (plain Node) can load this file too.
import { LESSONS, UNITS } from "../data/lessons.ts";
import { pick, shuffle } from "./exercises.ts";

export type GameItem = { es: string; en: string };
export type GameId = "rush" | "listen" | "memory" | "scramble" | "truefalse" | "speak";
export type GameInfo = {
  id: GameId;
  emoji: string;
  title: string;
  blurb: string;
  /** What it trains, shown as a tag. */
  skill: string;
  /** Card color (theme variable). */
  color: string;
  /** Time limit in seconds; null = play until the rounds run out. */
  seconds: number | null;
  howTo: string;
  /** Keyboard shortcuts, shown on desktop. */
  keys: string;
};

export const GAMES: GameInfo[] = [
  {
    id: "rush",
    emoji: "⚡",
    title: "Word Rush",
    blurb: "Pick the meaning before time runs out. Streaks multiply your points.",
    skill: "Reading",
    color: "var(--color-terra)",
    seconds: 60,
    howTo: "A Spanish phrase appears. Tap its English meaning. 3 in a row = 2× points, 6 = 3×, 9 = 4×. A miss costs 3 seconds.",
    keys: "1–4 to answer",
  },
  {
    id: "listen",
    emoji: "🎧",
    title: "Listen & Pick",
    blurb: "Hear it, find it. Train your ear for real Spanish.",
    skill: "Listening",
    color: "var(--color-olive)",
    seconds: 60,
    howTo: "Lola says a phrase. Tap the one you heard. Replay as often as you like. A miss costs 3 seconds.",
    keys: "1–4 to answer · Space to replay",
  },
  {
    id: "memory",
    emoji: "🃏",
    title: "Memory Match",
    blurb: "Flip cards and pair each Spanish phrase with its meaning.",
    skill: "Memory",
    color: "var(--color-saffron)",
    seconds: null,
    howTo: "Flip two cards. If the Spanish and English match, they stay. Fewer flips and less time = more points.",
    keys: "Click to flip",
  },
  {
    id: "scramble",
    emoji: "🔤",
    title: "Scramble",
    blurb: "Rebuild the Spanish from shuffled letters. Spelling counts!",
    skill: "Spelling",
    color: "var(--color-terra-dark)",
    seconds: null,
    howTo: "Tap the letters in the right order to spell the Spanish. Tap a placed letter to take it back. 8 words per game.",
    keys: "Type letters · Backspace to undo",
  },
  {
    id: "truefalse",
    emoji: "✅",
    title: "True or False",
    blurb: "Is that the right translation? Decide fast!",
    skill: "Speed",
    color: "var(--color-olive)",
    seconds: 45,
    howTo: "A Spanish phrase and an English meaning appear. Is it a match? A miss costs 2 seconds.",
    keys: "← false · → true",
  },
  {
    id: "speak",
    emoji: "🎤",
    title: "Speak Sprint",
    blurb: "Say as many phrases out loud as you can in 90 seconds.",
    skill: "Speaking",
    color: "var(--color-terra)",
    seconds: 90,
    howTo: "Read the English, then say it in Spanish. Can't use the mic? Type it instead. Skip anything you don't know.",
    keys: "Enter to send · Esc to skip",
  },
];

export const gameById = (id: string) => GAMES.find((g) => g.id === id) ?? null;

/** Below this many phrases from finished lessons, games top up with the first units' phrases. */
export const MIN_POOL = 16;

function dedupe(items: GameItem[]): GameItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = i.es.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** The phrases games use: everything from lessons the learner has finished, topped up with starter phrases. */
export function gamePool(doneSlugs: Iterable<string>): { items: GameItem[]; fromLessons: number } {
  const done = new Set(doneSlugs);
  const mine = dedupe(LESSONS.filter((l) => done.has(l.slug)).flatMap((l) => l.items.map(({ es, en }) => ({ es, en }))));
  if (mine.length >= MIN_POOL) return { items: mine, fromLessons: mine.length };
  const starterSlugs = new Set(UNITS.slice(0, 2).flatMap((u) => u.slugs));
  const starter = LESSONS.filter((l) => starterSlugs.has(l.slug)).flatMap((l) => l.items.map(({ es, en }) => ({ es, en })));
  return { items: dedupe([...mine, ...starter]), fromLessons: mine.length };
}

/** Points for a right answer: 10 × the combo multiplier (1× → 4× as the streak grows). */
export const comboMultiplier = (streak: number) => Math.min(4, 1 + Math.floor(streak / 3));

/** One multiple-choice round: show `item`, pick the right `answer` ("en" or "es") from 4 options. */
export function choiceRound(pool: GameItem[], answer: "en" | "es", avoid?: GameItem) {
  const candidates = pool.length > 1 && avoid ? pool.filter((p) => p.es !== avoid.es) : pool;
  const item = pick(candidates);
  const wrong = [...new Set(shuffle(pool.filter((p) => p.es !== item.es)).map((p) => p[answer]))].filter((o) => o !== item[answer]);
  return { item, options: shuffle([item[answer], ...wrong.slice(0, 3)]) };
}

/** One true/false round: half the time the English really belongs to the Spanish. */
export function trueFalseRound(pool: GameItem[], avoid?: GameItem) {
  const candidates = pool.length > 1 && avoid ? pool.filter((p) => p.es !== avoid.es) : pool;
  const item = pick(candidates);
  const others = pool.filter((p) => p.en !== item.en);
  const isTrue = others.length === 0 || Math.random() < 0.5;
  return { item, shown: isTrue ? item.en : pick(others).en, isTrue };
}

/** Spanish without punctuation, lowercased: what Scramble asks the learner to spell. */
export const scrambleTarget = (es: string) => es.replace(/[¿?¡!.,;:"]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Phrases short enough to spell from tiles (up to 3 words, 14 letters), shortest-first mix. */
export function scrambleWords(pool: GameItem[], n: number): GameItem[] {
  const fits = pool.filter((p) => {
    const t = scrambleTarget(p.es);
    return t.replace(/ /g, "").length >= 3 && t.replace(/ /g, "").length <= 14 && t.split(" ").length <= 3;
  });
  return shuffle(fits.length >= n ? fits : pool).slice(0, n);
}

/** The letters of a target (no spaces), shuffled so they never start in the right order. */
export function scrambleLetters(target: string): string[] {
  const letters = target.replace(/ /g, "").split("");
  if (new Set(letters).size < 2) return letters;
  for (let i = 0; i < 10; i++) {
    const s = shuffle(letters);
    if (s.join("") !== letters.join("")) return s;
  }
  return [...letters].reverse();
}

export type MemoryCard = { id: number; pair: number; text: string; lang: "es" | "en" };

/** `pairs` Spanish/English pairs as a shuffled deck of cards. */
export function memoryDeck(pool: GameItem[], pairs = 6): MemoryCard[] {
  const chosen: GameItem[] = [];
  for (const item of shuffle(pool)) {
    if (chosen.length >= pairs) break;
    if (chosen.some((c) => c.en === item.en)) continue; // two cards with the same English would be ambiguous
    chosen.push(item);
  }
  return shuffle(
    chosen.flatMap((item, pair) => [
      { id: pair * 2, pair, text: item.es, lang: "es" as const },
      { id: pair * 2 + 1, pair, text: item.en, lang: "en" as const },
    ]),
  );
}

/** Memory Match finish bonus: up to 100 for a tidy, quick game (−8 per wasted flip, −1 per 2 seconds). */
export function memoryBonus(pairs: number, moves: number, seconds: number): number {
  const wasted = Math.max(0, moves - pairs);
  return Math.max(0, 100 - wasted * 8 - Math.round(seconds / 2));
}
