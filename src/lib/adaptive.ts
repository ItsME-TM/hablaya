/**
 * The daily learning job's rules (api/adaptive/daily). Kept free of database and network code so they can be
 * tested on their own.
 *
 * Once a day, for every learner who did something:
 * 1. save one progress record for the day (lessons, answers, new words, Talk, calls),
 * 2. turn the Talk corrections and call lines since the last run into Review cards, due right away,
 * 3. set Lola's level from the last 7 days of Talk and pick the words Talk, calls and AI lessons work in next.
 * Then old records are rolled into monthly ones and raw rows the app no longer reads are removed.
 */
import { baseTalkLevel, type TalkLevel } from "./talkLevel.ts";

/** How far back a run catches up when earlier days were missed (GitHub sometimes skips scheduled runs). */
export const MAX_CATCH_UP_DAYS = 7;
/** Review cards made from one learner's mistakes in one run, so Review isn't flooded after a long chat. */
export const MAX_CARDS_PER_RUN = 6;
/** Mistakes and call lines sent to the AI per learner per run. */
export const MAX_MISTAKES_PER_RUN = 20;
export const MAX_CALL_LINES_PER_RUN = 30;
/** Mistakes the AI couldn't turn into cards are dropped after this many days instead of being retried forever. */
export const GIVE_UP_AFTER_DAYS = 7;
/** Words Talk and calls work in, and words Lola can use freely. */
export const FOCUS_SIZE = 8;
export const STRONG_SIZE = 10;
/** learner_focus older than this is ignored and Talk falls back to reading progress directly. */
export const FOCUS_FRESH_DAYS = 3;

/** How long rows are kept. The database function adaptive_cleanup uses these as its arguments. */
export const RETENTION = {
  dailyDays: 120, // learner_daily, then rolled into learner_monthly
  rawDays: 180, // attempts and sessions (the app reads only the last few hours)
  mistakeDays: 30, // learning_mistakes after they became Review cards
  callTextDays: 30, // what was said on a call, after it became Review cards
  callDays: 365, // call_logs rows (length and date stay for the records until then)
  chatTextDays: 180, // text of Talk chats not touched since (the row stays: it counts toward the level)
} as const;

const DAY_MS = 86_400_000;

/** YYYY-MM-DD of a moment in UTC. */
export function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function shiftDay(day: string, n: number): string {
  return utcDay(new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS));
}

export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && utcDay(new Date(`${v}T00:00:00Z`)) === v;

/**
 * The days a run should process, oldest first: every finished UTC day after the last finished run, up to
 * yesterday, at most MAX_CATCH_UP_DAYS of them. With no earlier run, just yesterday.
 */
/**
 * A day asked for by hand: null when none was asked, the day when it's finished (before today in UTC),
 * or an error, so a day that isn't over yet is never quietly swapped for another one.
 */
export function askedDay(value: unknown, now: Date): { day: string | null; error?: string } {
  if (value === undefined || value === null || value === "") return { day: null };
  if (!isDay(value)) return { day: null, error: "The day must look like 2026-12-16." };
  if (value >= utcDay(now)) return { day: null, error: `Pick a day before ${utcDay(now)} (UTC). That day isn't over yet.` };
  return { day: value };
}

export function daysToProcess(lastDone: string | null, now: Date, max = MAX_CATCH_UP_DAYS): string[] {
  const yesterday = shiftDay(utcDay(now), -1);
  if (lastDone && lastDone >= yesterday) return [];
  const first = lastDone ? shiftDay(lastDone, 1) : yesterday;
  const start = first < shiftDay(yesterday, -(max - 1)) ? shiftDay(yesterday, -(max - 1)) : first;
  const out: string[] = [];
  for (let d = start; d <= yesterday; d = shiftDay(d, 1)) out.push(d);
  return out;
}

export type DayStats = {
  xp: number;
  lessons: number;
  seconds: number;
  answers: number;
  answers_right: number;
  new_words: number;
  words_learned: number;
  words_due: number;
  talk_chats: number;
  talk_turns: number;
  talk_corrections: number;
  calls: number;
  call_seconds: number;
  conversations: number;
  recent_scenes: string[];
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

/** Reads adaptive_user_day's JSON defensively (counts come back as numbers or numeric strings). */
export function parseDayStats(raw: unknown): DayStats {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    xp: num(r.xp),
    lessons: num(r.lessons),
    seconds: num(r.seconds),
    answers: num(r.answers),
    answers_right: num(r.answers_right),
    new_words: num(r.new_words),
    words_learned: num(r.words_learned),
    words_due: num(r.words_due),
    talk_chats: num(r.talk_chats),
    talk_turns: num(r.talk_turns),
    talk_corrections: num(r.talk_corrections),
    calls: num(r.calls),
    call_seconds: num(r.call_seconds),
    conversations: num(r.conversations),
    recent_scenes: Array.isArray(r.recent_scenes) ? r.recent_scenes.filter((s): s is string => typeof s === "string").slice(0, 5) : [],
  };
}

/** The counted columns of a learner_daily row. */
export function dailyCounts(s: DayStats) {
  return {
    xp: s.xp,
    lessons: s.lessons,
    seconds: s.seconds,
    answers: s.answers,
    answers_right: s.answers_right,
    new_words: s.new_words,
    words_learned: s.words_learned,
    words_due: s.words_due,
    talk_chats: s.talk_chats,
    talk_turns: s.talk_turns,
    talk_corrections: s.talk_corrections,
    calls: s.calls,
    call_seconds: s.call_seconds,
  };
}

const clamp = (n: number): TalkLevel => Math.min(5, Math.max(1, Math.round(n))) as TalkLevel;

/**
 * Lola's level for the coming days: the base level from words learned and chats, one step easier when at least
 * half of the last week's Talk answers needed a fix, one step harder when hardly any did. Needs 6+ answers
 * before it moves, so one short chat doesn't swing it.
 */
export function dailyLevel(wordsLearned: number, conversations: number, week: { turns: number; corrections: number }): TalkLevel {
  const base = baseTalkLevel(wordsLearned, conversations);
  if (week.turns < 6) return base;
  const rate = week.corrections / week.turns;
  if (rate >= 0.5) return clamp(base - 1);
  if (rate <= 0.15) return clamp(base + 1);
  return base;
}

export type WordRow = {
  term: string;
  times_correct: number;
  times_wrong: number;
  repetitions: number;
  last_score: number | null;
  next_review: string;
};

/**
 * Focus words: the ones the learner gets wrong most (more wrong than right, or a low last score), then the
 * most overdue. Strong words: answered right several times in a row, so Lola can use them freely.
 */
export function pickFocus(words: readonly WordRow[], now: Date): { focus: string[]; strong: string[] } {
  const t = now.getTime();
  const struggling = words
    .filter((w) => w.times_wrong > 0 && (w.times_wrong >= w.times_correct || (w.last_score ?? 100) < 60))
    .sort((a, b) => b.times_wrong - b.times_correct - (a.times_wrong - a.times_correct) || (a.last_score ?? 100) - (b.last_score ?? 100));
  const overdue = words
    .filter((w) => Date.parse(w.next_review) <= t)
    .sort((a, b) => Date.parse(a.next_review) - Date.parse(b.next_review));
  const focus: string[] = [];
  for (const w of [...struggling, ...overdue]) {
    if (focus.length >= FOCUS_SIZE) break;
    if (!focus.includes(w.term)) focus.push(w.term);
  }
  const strong = words
    .filter((w) => w.repetitions >= 3 && !focus.includes(w.term))
    .sort((a, b) => b.repetitions - a.repetitions || b.times_correct - a.times_correct)
    .slice(0, STRONG_SIZE)
    .map((w) => w.term);
  return { focus, strong };
}

export type Mistake = { said: string; fix: string; scenario?: string | null };
export type CallLine = { who: "you" | "lola"; text: string };
export type Card = { es: string; en: string };

/** The learner's lines from saved calls, trimmed, newest calls first, at most MAX_CALL_LINES_PER_RUN. */
export function learnerLines(calls: readonly { turns: unknown }[]): string[] {
  const out: string[] = [];
  for (const c of calls) {
    if (!Array.isArray(c.turns)) continue;
    for (const t of c.turns as unknown[]) {
      const line = t as Partial<CallLine>;
      if (line?.who !== "you" || typeof line.text !== "string") continue;
      const text = line.text.trim().slice(0, 200);
      if (text.split(/\s+/).length >= 2) out.push(text);
      if (out.length >= MAX_CALL_LINES_PER_RUN) return out;
    }
  }
  return out;
}

/** Prompt that turns a day's mistakes and call lines into short Review cards. */
export function cardsPrompt(mistakes: readonly Mistake[], callLines: readonly string[]): { system: string; user: string } {
  const system = `You make Spanish flashcards (Latin American Spanish) for a learner from their own practice.
From the corrections and the learner's call lines below, pick up to ${MAX_CARDS_PER_RUN} short, useful phrases the learner got wrong or struggled to say.
Each card is the CORRECT Spanish (2 to 6 words, natural, correct accents) and its English meaning.
Skip anything already correct, names, and anything that isn't Spanish practice. If nothing is worth a card, return an empty list.
Respond ONLY with JSON: {"cards": [{"es": string, "en": string}]}`;
  const parts: string[] = [];
  if (mistakes.length) {
    parts.push(
      "Corrections from typed Talk (what they said, then Lola's fix):\n" +
        mistakes.map((m, i) => `${i + 1}. said: ${m.said.slice(0, 200)} | fix: ${m.fix.slice(0, 200)}`).join("\n"),
    );
  }
  if (callLines.length) parts.push("What they said on voice calls:\n" + callLines.map((l) => `- ${l}`).join("\n"));
  return { system, user: parts.join("\n\n") || "Nothing today." };
}

/** Reads the AI's cards, keeping only short, clean ones and no repeats. */
export function parseCards(text: string): Card[] {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return [];
  let data: unknown;
  try {
    data = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  const list = (data as { cards?: unknown })?.cards;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: Card[] = [];
  for (const c of list) {
    const es = typeof c?.es === "string" ? c.es.trim().replace(/\s+/g, " ") : "";
    const en = typeof c?.en === "string" ? c.en.trim().replace(/\s+/g, " ") : "";
    if (!es || !en || es.length > 80 || en.length > 120) continue;
    const words = es.split(" ").length;
    if (words < 1 || words > 8) continue;
    const key = es.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ es, en });
    if (out.length >= MAX_CARDS_PER_RUN) break;
  }
  return out;
}

/** True when an unprocessed mistake or call is old enough to give up on (the AI kept failing). */
export function isStale(createdAt: string, now: Date, days = GIVE_UP_AFTER_DAYS): boolean {
  return now.getTime() - Date.parse(createdAt) > days * DAY_MS;
}

export type Focus = { talk_level: number; focus_terms: string[]; strong_terms: string[]; recent_scenes: string[]; updated_at: string };

/** Whether a saved focus is recent enough for Talk and calls to use. */
export function focusIsFresh(f: Pick<Focus, "updated_at"> | null | undefined, now: Date): boolean {
  if (!f?.updated_at) return false;
  return now.getTime() - Date.parse(f.updated_at) <= FOCUS_FRESH_DAYS * DAY_MS;
}

/** Extra prompt lines for Talk and calls from the learner's focus (empty when there's nothing to add). */
export function focusPromptLines(strong: readonly string[], recentScenes: readonly string[], currentScene: string): string {
  const lines: string[] = [];
  if (strong.length) lines.push(`- They already know these well, so use them freely: ${strong.join(", ")}.`);
  const others = recentScenes.filter((s) => s !== currentScene).slice(0, 3);
  if (others.length) lines.push(`- They recently practised these scenes, so a quick callback is welcome: ${others.join(", ")}.`);
  return lines.join("\n");
}
