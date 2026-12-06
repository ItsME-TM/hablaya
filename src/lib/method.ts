/**
 * The learner's own method ("The Linked Mind"): a daily why, explain-it-simply (Feynman), a weekly "use it"
 * journal, weekly connections to other subjects, the monthly map redraw and the per-unit "learned" checklist.
 * Pure helpers plus a small localStorage store (self-check notes stay on this device; nothing is graded by the server).
 */
import { GUIDES } from "../data/guides.ts";
import { LESSONS } from "../data/lessons.ts";
import { addDays, localDay } from "./progress.ts";
import { normalize } from "./score.ts";

export type WhyCard = { key: string; unit: number; title: string; body: string };

/** Every guide tip as a why-card, keyed "unit-index" (unit is 1-based). */
export const WHY_CARDS: WhyCard[] = GUIDES.flatMap((guide, unitIndex) =>
  guide.tips.map((tip, tipIndex) => ({ key: `${unitIndex + 1}-${tipIndex}`, unit: unitIndex + 1, ...tip })),
);

/** Days since 2000-01-01 for a YYYY-MM-DD day, used to rotate the daily cards. */
export function dayNumber(day: string): number {
  return Math.round((Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - Date.UTC(2000, 0, 1)) / 864e5);
}

/**
 * Today's "ask why" card: rotates through the tips of the units the learner has reached (1-based `reachedUnit`),
 * so it never asks about grammar they haven't met yet.
 */
export function whyOfTheDay(day: string, reachedUnit: number): WhyCard {
  const reached = WHY_CARDS.filter((card) => card.unit <= Math.max(1, reachedUnit));
  return reached[dayNumber(day) % reached.length];
}

/** Monday of the week a day falls in (YYYY-MM-DD), the key for weekly tasks. */
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const sinceMonday = (weekday + 6) % 7;
  return addDays(day, -sinceMonday);
}

/** Spanish words the learner has met (from finished lessons), normalized. Short words (el, de, y) are left out. */
export const MIN_KNOWN_WORD_LENGTH = 3;
export function knownWords(doneSlugs: Iterable<string>): Set<string> {
  const done = new Set(doneSlugs);
  const known = new Set<string>();
  for (const lesson of LESSONS) {
    if (!done.has(lesson.slug)) continue;
    for (const item of lesson.items) {
      for (const word of normalize(item.es).split(" ")) {
        if (word.length >= MIN_KNOWN_WORD_LENGTH) known.add(word);
      }
    }
  }
  return known;
}

/** The distinct learned words used in a piece of writing (for the "use it" journal). */
export function usedKnownWords(text: string, known: Set<string>): string[] {
  return [...new Set(normalize(text).split(" ").filter((word) => known.has(word)))];
}

/** A journal entry counts as "used" once it has this many learned words in it. */
export const USE_IT_GOAL = 8;

/** "Connect across subjects": Spanish for the learner's other worlds (tech, money, markets), with hooks. */
export const CONNECT_WORDS: { es: string; en: string; hook: string; world: "tech" | "money" }[] = [
  { es: "la acción", en: "share (stock)", hook: "an action you own in a company", world: "money" },
  { es: "la bolsa", en: "stock market", hook: "a bag where everyone puts their money", world: "money" },
  { es: "el mercado", en: "market", hook: "merchant, mercantile", world: "money" },
  { es: "la ganancia", en: "profit", hook: "gain", world: "money" },
  { es: "la pérdida", en: "loss", hook: "perdition: lost", world: "money" },
  { es: "invertir", en: "to invest", hook: "invest", world: "money" },
  { es: "el dividendo", en: "dividend", hook: "same word", world: "money" },
  { es: "la tasa de interés", en: "interest rate", hook: "tax / rate + interest", world: "money" },
  { es: "subir / bajar", en: "to go up / down", hook: "the market sube when it 'soars up'", world: "money" },
  { es: "el riesgo", en: "risk", hook: "risk", world: "money" },
  { es: "el servidor", en: "server", hook: "server", world: "tech" },
  { es: "la base de datos", en: "database", hook: "base of data", world: "tech" },
  { es: "la nube", en: "cloud", hook: "nebula (a cloud in space)", world: "tech" },
  { es: "el código", en: "code", hook: "code", world: "tech" },
  { es: "la red", en: "network", hook: "a net: red de pesca = fishing net", world: "tech" },
  { es: "el usuario", en: "user", hook: "user", world: "tech" },
  { es: "la contraseña", en: "password", hook: "counter-sign: the sign you give back", world: "tech" },
  { es: "programar", en: "to program", hook: "program", world: "tech" },
  { es: "el error", en: "bug / error", hook: "error", world: "tech" },
  { es: "la cola de mensajes", en: "message queue", hook: "cola = queue (a line, like a tail)", world: "tech" },
];

/** Starter ideas for the weekly connection hour; the learner writes their own links. */
export const CONNECT_PROMPTS = [
  "A Spanish verb ending is like a function parameter: it tells you who is acting.",
  "Ser vs estar is like a constant vs a variable: identity vs current state.",
  "Gender agreement is like a type check: el + libro must match, or it 'fails to compile'.",
  "Spaced review is like compound interest: small, regular deposits grow fastest.",
  "Market panic spreads like a cascading failure; un rumor spreads the same way.",
];

// ---------- Device store ----------

const KEY = "hablaya-method";

export type MethodStore = {
  /** Day the why card was last opened. */
  whyDay?: string;
  /** Feynman self-checks: why-card key → "clear" or "gap" (gaps come back first). */
  explained: Record<string, "clear" | "gap">;
  /** Days the learner explained something (the routine asks for 3 a week). */
  explainDays: string[];
  /** Use-it journal: one entry per week. */
  journal: Record<string, string>;
  /** Connection hour: the learner's own links, one list per week. */
  connections: Record<string, string[]>;
  /** Map redraws from memory: day → how many parts recalled. */
  mapRedraws: Record<string, number>;
  /** "Before you call a topic learned" ticks: unit number → ticked item ids. */
  checklist: Record<string, string[]>;
};

export function emptyStore(): MethodStore {
  return { explained: {}, explainDays: [], journal: {}, connections: {}, mapRedraws: {}, checklist: {} };
}

/** Reads the store; anything missing or broken comes back empty (it's only a convenience). */
export function loadMethod(): MethodStore {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...emptyStore(), ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    return emptyStore();
  }
}

export function saveMethod(store: MethodStore) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {}
}

/** Feynman: the next card to explain. Earlier gaps come back first, then cards never explained, in path order. */
export function nextToExplain(store: MethodStore, reachedUnit: number): WhyCard | null {
  const reached = WHY_CARDS.filter((card) => card.unit <= Math.max(1, reachedUnit));
  return reached.find((card) => store.explained[card.key] === "gap") ?? reached.find((card) => !store.explained[card.key]) ?? null;
}

/** How many of the last 7 days (including today) had an explanation. */
export function explainsThisWeek(store: MethodStore, today: string): number {
  const weekAgo = addDays(today, -6);
  return store.explainDays.filter((day) => day >= weekAgo && day <= today).length;
}

/** Today's date on this device (YYYY-MM-DD). */
export const today = () => localDay();

/** The doc's "Before you call a topic learned" list. */
export const LEARNED_CHECKLIST = [
  { id: "map", text: "I can draw the big-picture map from memory", href: "/learn/map" },
  { id: "explain", text: "I can explain it simply, without jargon", href: "/method#explain" },
  { id: "why", text: "I know why it works, not only what it is", href: null },
  { id: "linked", text: "I've linked it to at least two things I already knew", href: null },
  { id: "recalled", text: "I've recalled it on three spaced days", href: "/review" },
  { id: "used", text: "I've used it in something real", href: "/method#use" },
] as const;
