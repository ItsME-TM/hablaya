/** Games: the list, the word pool and round builders. Pure functions, used by server and browser. */

// Relative imports with extensions so the unit tests (plain Node) can load this file too.
import { LESSONS } from "../data/lessons.ts";
import { pick, shuffle } from "./exercises.ts";
import { PASS_SCORE } from "./score.ts";

/** A game phrase. `w` = how often it should come up (1 = normal; see phraseWeight). */
export type GameItem = { es: string; en: string; w?: number };
export type GameId =
  | "rush"
  | "listen"
  | "memory"
  | "scramble"
  | "truefalse"
  | "speak"
  | "rain"
  | "pinata"
  | "gap"
  | "builder"
  | "pairs"
  | "dictation"
  | "verbs"
  | "gender"
  | "sounds"
  | "quest"
  | "echo"
  | "crossword"
  /** Started from Friends, so not in GAMES (see duel.ts). */
  | "duel";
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
  {
    id: "rain",
    emoji: "🌧️",
    title: "Word Rain",
    blurb: "Spanish words fall from the sky. Catch the right one before it lands!",
    skill: "Reflexes",
    color: "var(--color-sky)",
    seconds: null,
    howTo: "An English meaning shows at the top. Tap the falling Spanish that matches it before it hits the ground. Each wave falls faster. 3 lives.",
    keys: "1–3 to catch",
  },
  {
    id: "pinata",
    emoji: "🪅",
    title: "Piñata",
    blurb: "Guess the Spanish word letter by letter before the piñata breaks.",
    skill: "Spelling",
    color: "var(--color-lavender)",
    seconds: null,
    howTo: "You get the English. Guess the letters of the Spanish. Every wrong letter cracks the piñata; 6 cracks and it breaks. Accents are filled in for you. 5 words per game.",
    keys: "Type letters",
  },
  {
    id: "gap",
    emoji: "🧩",
    title: "Fill the Gap",
    blurb: "One word is missing. Pick the piece that completes the phrase.",
    skill: "Grammar",
    color: "var(--color-saffron)",
    seconds: 60,
    howTo: "A Spanish phrase appears with one word missing, plus its English. Tap the word that fills the gap. A miss costs 3 seconds.",
    keys: "1–4 to answer",
  },
  {
    id: "builder",
    emoji: "🧱",
    title: "Sentence Builder",
    blurb: "Put the shuffled words in the right order. Watch out for the extra word!",
    skill: "Word order",
    color: "var(--color-terra)",
    seconds: null,
    howTo: "Read the English, then tap the Spanish words in the right order. One word doesn't belong. Tap a placed word to take it back. 8 phrases per game.",
    keys: "Backspace to undo",
  },
  {
    id: "pairs",
    emoji: "🔗",
    title: "Pair Pop",
    blurb: "Match Spanish to English as fast as you can. Clear the board for a bonus.",
    skill: "Speed",
    color: "var(--color-olive)",
    seconds: 60,
    howTo: "Tap a Spanish phrase, then its English (or the other way round). Matches pop. Clear all 5 for +20 and a fresh board. A wrong pair costs 2 seconds.",
    keys: "Click to match",
  },
  {
    id: "dictation",
    emoji: "✍️",
    title: "Dictation",
    blurb: "Lola says it, you write it. Ear and spelling in one.",
    skill: "Listening",
    color: "var(--color-sky)",
    seconds: null,
    howTo: "Listen to the phrase and type exactly what you hear. Accents and punctuation don't count. Peek at the English for half points. 8 phrases per game.",
    keys: "Enter to check · Space in empty box to replay",
  },
  {
    id: "verbs",
    emoji: "🏋️",
    title: "Verb Gym",
    blurb: "Conjugate on the spot: present, past, used-to and future. Irregulars included!",
    skill: "Verbs",
    color: "var(--color-lavender)",
    seconds: null,
    howTo: "You get a person, a verb and a tense (nosotros · comer · Past). Type the form (comimos). A missing accent counts for half points. Miss one and Lola shows you the rule. Pick the tenses you want at the top. 10 verbs per game.",
    keys: "Enter to check / next",
  },
  {
    id: "gender",
    emoji: "⚖️",
    title: "El or La?",
    blurb: "Is it el día or la día? Learn noun genders, tricky exceptions included.",
    skill: "Grammar",
    color: "var(--color-terra-dark)",
    seconds: 60,
    howTo: "A noun appears. Tap el or la. Watch out for the exceptions: el problema, la mano, el agua. Miss one and Lola tells you the rule. A miss costs 2 seconds.",
    keys: "← el · → la",
  },
  {
    id: "sounds",
    emoji: "👂",
    title: "Sound Pairs",
    blurb: "Pero or perro? Papa or papá? Train your ear for the sounds that change the meaning.",
    skill: "Pronunciation",
    color: "var(--color-sky)",
    seconds: null,
    howTo: "Lola says one word of a pair. Tap the one you heard. Replay as often as you like (more than twice = fewer points). After a miss, hear both side by side. 12 sounds per game.",
    keys: "1–4 to answer · Space to replay",
  },
  {
    id: "quest",
    emoji: "🗨️",
    title: "Conversation Quest",
    blurb: "Order breakfast, catch a taxi, see a doctor. Pick the replies that get you through.",
    skill: "Conversation",
    color: "var(--color-olive)",
    seconds: null,
    howTo: "Pick a scene. Someone talks to you: tap the reply that fits. Pick a wrong one and you get a hint, then try again for fewer points. Tap EN to see the English.",
    keys: "1–3 to reply",
  },
  {
    id: "echo",
    emoji: "🦜",
    title: "Echo",
    blurb: "Repeat after Lola. The sentence grows every time you get it right.",
    skill: "Speaking",
    color: "var(--color-sky)",
    seconds: null,
    howTo: "Lola says a few words. Say them back (or type them). Get it right and the sentence grows. Longer sentences score more, and showing the words scores less. 3 sentences, 3 lives.",
    keys: "Enter to check",
  },
  {
    id: "crossword",
    emoji: "✏️",
    title: "Mini Crossword",
    blurb: "A small crossword from your own words: English clues, Spanish answers.",
    skill: "Spelling",
    color: "var(--color-saffron)",
    seconds: null,
    howTo: "Tap a clue or a square, then type the Spanish word, without el or la. Accents are filled in for you, but ñ is its own letter. Stuck? 💡 gives you a letter for fewer points.",
    keys: "Type letters · Backspace to delete",
  },
];

/** The games' skill tags, in the order they first appear (for the hub's filter). */
export const GAME_SKILLS: string[] = [...new Set(GAMES.map((g) => g.skill))];

export const gameById = (id: string) => GAMES.find((g) => g.id === id) ?? null;

/** Below this many phrases from finished lessons, games top up with the next (simplest unseen) lessons. */
export const MIN_POOL = 16;
/** At most this many phrases per game load, drawn by weight, so every visit plays a different mix. */
export const MAX_POOL = 60;
/** The newest lessons finished (in path order) come up a little more: they're freshest in memory. */
const RECENT_LESSONS = 3;
/** Phrases from lessons not done yet (new learners only) come up a little less than practised ones. */
const PREVIEW_WEIGHT = 0.8;

/** What the database knows about one phrase (a `user_words` row). */
export type WordStats = {
  term: string;
  times_correct: number;
  times_wrong: number;
  interval_days: number;
  last_score: number | null;
  next_review: string;
};

/**
 * How often a phrase should come up in games (1 = normal). Due and often-missed phrases come up more,
 * phrases known solidly for weeks come up less, so games practise what the learner actually needs.
 */
export function phraseWeight(s: WordStats | undefined, now: number, recentLesson = false): number {
  let w = 1;
  if (s) {
    if (Date.parse(s.next_review) <= now) w += 1.5; // due for review
    if (s.times_wrong > s.times_correct) w += 1.5; // missed more often than not
    else if (s.times_wrong > 0) w += 0.5;
    if (s.last_score !== null && s.last_score < PASS_SCORE) w += 1; // got it wrong last time
    if (s.interval_days >= 14 && s.times_wrong === 0) w *= 0.4; // solid: just a light refresher
  }
  if (recentLesson) w += 0.5;
  return Math.round(w * 100) / 100;
}

/**
 * Random order where heavier phrases tend to come first (weighted shuffle: key = random^(1/weight)).
 * Phrases in `recent` (played lately on this device) are pushed back so the next game feels new.
 */
export function weightedShuffle(items: GameItem[], recent: ReadonlySet<string> = new Set(), rand = Math.random): GameItem[] {
  return items
    .map((item) => {
      const w = Math.max(0.01, (item.w ?? 1) * (recent.has(item.es) ? 0.25 : 1));
      return { item, key: rand() ** (1 / w) };
    })
    .sort((a, b) => b.key - a.key)
    .map((x) => x.item);
}

/**
 * A game's supply of phrases: walks a weighted shuffle so nothing repeats until every phrase has been
 * shown, then reshuffles (never starting with the phrase just shown). `onDraw` sees each phrase drawn.
 */
export function createDeck(items: GameItem[], recent: ReadonlySet<string> = new Set(), onDraw?: (item: GameItem) => void) {
  let order = weightedShuffle(items, recent);
  let i = 0;
  let last: GameItem | null = null;
  return {
    next(): GameItem {
      if (i >= order.length) {
        order = weightedShuffle(items);
        i = 0;
        if (order.length > 1 && order[0].es === last?.es) order.push(order.shift()!);
      }
      last = order[i++];
      onDraw?.(last);
      return last;
    },
  };
}

function dedupe(items: GameItem[]): GameItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = i.es.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * The phrases games use, weighted by what the learner knows (see phraseWeight):
 * - phrases from lessons they've finished, using their review stats from `words`;
 * - new learners (fewer than MIN_POOL) are topped up from the next lessons on the path, which are the
 *   simplest ones they haven't done, instead of a fixed starter set;
 * - at most MAX_POOL per load, drawn by weight, so each visit plays a different mix.
 */
export function gamePool(
  doneSlugs: Iterable<string>,
  words: WordStats[] = [],
  now = Date.now(),
): { items: GameItem[]; fromLessons: number } {
  const done = new Set(doneSlugs);
  const stats = new Map(words.map((s) => [s.term.toLowerCase(), s]));
  const doneLessons = LESSONS.filter((l) => done.has(l.slug)); // path order: easiest first
  const recent = new Set(doneLessons.slice(-RECENT_LESSONS).map((l) => l.slug));
  const mine = dedupe(
    doneLessons.flatMap((l) =>
      l.items.map(({ es, en }) => ({ es, en, w: phraseWeight(stats.get(es.toLowerCase()), now, recent.has(l.slug)) })),
    ),
  );
  if (mine.length >= MIN_POOL) return { items: weightedShuffle(mine).slice(0, MAX_POOL), fromLessons: mine.length };

  // New learner: whole lessons from the start of the path they haven't done, a few more than needed for variety.
  const preview: GameItem[] = [];
  for (const l of LESSONS) {
    if (mine.length + preview.length >= MIN_POOL * 1.5) break;
    if (done.has(l.slug)) continue;
    preview.push(...l.items.map(({ es, en }) => ({ es, en, w: PREVIEW_WEIGHT })));
  }
  return { items: dedupe([...mine, ...preview]), fromLessons: mine.length };
}

/**
 * How many different phrases the learner's finished lessons hold: the same number as `gamePool(...).fromLessons`,
 * without needing word stats (the games list only shows this count).
 */
export function lessonPhraseCount(doneSlugs: Iterable<string>): number {
  const done = new Set(doneSlugs);
  const phrases = new Set(LESSONS.filter((l) => done.has(l.slug)).flatMap((l) => l.items.map((i) => i.es.toLowerCase())));
  return phrases.size;
}

/** One answer in a game. `helped` = the learner used a hint or peeked at the answer. */
export type GameAnswer = { es: string; ok: boolean; helped?: boolean };

/** Games where the learner produces the Spanish (recall); the others only ask them to recognise it. */
const RECALL_GAMES: readonly GameId[] = ["scramble", "speak", "pinata", "crossword"];
/** Games whose answers update word memory (Memory Match and Pair Pop pairs can be found by elimination). */
export const MEMORY_GAMES: readonly GameId[] = [
  "rush",
  "listen",
  "truefalse",
  "scramble",
  "speak",
  "rain",
  "pinata",
  "gap",
  "builder",
  "dictation",
  "crossword",
];
/** Score saved for a phrase missed in a game: below a pass, so it comes back in Review soon. */
export const GAME_MISS_SCORE = 40;
/** At most this many phrases from one game update word memory. */
export const MAX_GAME_ANSWERS = 40;

/**
 * Turns a game's answers into one score per phrase for word memory:
 * any miss → GAME_MISS_SCORE; otherwise a clean right answer → 80 (recognition) or 100 (recall);
 * right only with help → nothing to record. The caller also skips right answers for phrases not yet due.
 */
export function summarizeGameAnswers(game: GameId, answers: GameAnswer[]): { es: string; score: number }[] {
  if (!MEMORY_GAMES.includes(game)) return [];
  const byPhrase = new Map<string, { missed: boolean; clean: boolean }>();
  for (const a of answers) {
    const s = byPhrase.get(a.es) ?? { missed: false, clean: false };
    if (!a.ok) s.missed = true;
    else if (!a.helped) s.clean = true;
    byPhrase.set(a.es, s);
  }
  const right = RECALL_GAMES.includes(game) ? 100 : 80;
  const out: { es: string; score: number }[] = [];
  for (const [es, s] of byPhrase) {
    if (s.missed) out.push({ es, score: GAME_MISS_SCORE });
    else if (s.clean) out.push({ es, score: right });
  }
  return out.slice(0, MAX_GAME_ANSWERS);
}

/** Points for a right answer: 10 × the combo multiplier (1× → 4× as the streak grows). */
export const comboMultiplier = (streak: number) => Math.min(4, 1 + Math.floor(streak / 3));

/**
 * One multiple-choice round: show a phrase, pick the right `answer` ("en" or "es") from 4 options.
 * `chosen` is the phrase to ask (from a deck); without it one is picked at random, never `avoid`.
 */
export function choiceRound(pool: GameItem[], answer: "en" | "es", avoid?: GameItem, chosen?: GameItem) {
  const candidates = pool.length > 1 && avoid ? pool.filter((p) => p.es !== avoid.es) : pool;
  const item = chosen ?? pick(candidates);
  const wrong = [...new Set(shuffle(pool.filter((p) => p.es !== item.es)).map((p) => p[answer]))].filter((o) => o !== item[answer]);
  return { item, options: shuffle([item[answer], ...wrong.slice(0, 3)]) };
}

/** One true/false round: half the time the English really belongs to the Spanish. `chosen` as in choiceRound. */
export function trueFalseRound(pool: GameItem[], avoid?: GameItem, chosen?: GameItem) {
  const candidates = pool.length > 1 && avoid ? pool.filter((p) => p.es !== avoid.es) : pool;
  const item = chosen ?? pick(candidates);
  const others = pool.filter((p) => p.en !== item.en);
  const isTrue = others.length === 0 || Math.random() < 0.5;
  return { item, shown: isTrue ? item.en : pick(others).en, isTrue };
}

/** Spanish without punctuation, lowercased: what Scramble asks the learner to spell. */
export const scrambleTarget = (es: string) => es.replace(/[¿?¡!.,;:"]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Phrases short enough to spell from tiles (up to 3 words, 14 letters), weighted, recently played last. */
export function scrambleWords(pool: GameItem[], n: number, recent: ReadonlySet<string> = new Set()): GameItem[] {
  const fits = pool.filter((p) => {
    const t = scrambleTarget(p.es);
    return t.replace(/ /g, "").length >= 3 && t.replace(/ /g, "").length <= 14 && t.split(" ").length <= 3;
  });
  return weightedShuffle(fits.length >= n ? fits : pool, recent).slice(0, n);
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

/** `pairs` Spanish/English pairs (weighted, recently played last) as a shuffled deck of cards. */
export function memoryDeck(pool: GameItem[], pairs = 6, recent: ReadonlySet<string> = new Set()): MemoryCard[] {
  const chosen: GameItem[] = [];
  for (const item of weightedShuffle(pool, recent)) {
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

/* ---------- Game of the day ---------- */

/** A stable number from a day string (FNV-1a), so everyone gets the same game on the same day. */
function daySeed(day: string): number {
  let hash = 2166136261;
  for (const ch of day) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** Today's featured game on the hub: the same all day, a different one most days. */
export function gameOfTheDay(day: string): GameInfo {
  return GAMES[daySeed(`game:${day}`) % GAMES.length];
}

/* ---------- Word Rain ---------- */

/** Spanish options falling in each wave. */
export const RAIN_OPTIONS = 3;
/** Fall time of the first wave, the fastest wave, and how much quicker each wave gets (ms). */
const RAIN_START_MS = 6500;
const RAIN_FASTEST_MS = 2800;
const RAIN_STEP_MS = 300;

/** How long a wave takes to reach the ground: a little faster every wave, never faster than RAIN_FASTEST_MS. */
export function rainFallMs(wave: number): number {
  return Math.max(RAIN_FASTEST_MS, RAIN_START_MS - wave * RAIN_STEP_MS);
}

/** One Word Rain wave: the phrase to catch plus other Spanish phrases falling beside it. */
export function rainRound(pool: GameItem[], avoid?: GameItem, chosen?: GameItem) {
  const { item, options } = choiceRound(pool, "es", avoid, chosen);
  const others = options.filter((o) => o !== item.es).slice(0, RAIN_OPTIONS - 1);
  return { item, options: shuffle([item.es, ...others]) };
}

/* ---------- Piñata ---------- */

/** Wrong letters before the piñata breaks. */
export const PINATA_MAX_MISSES = 6;
/** The letters on the Piñata keyboard (accents are filled in from the plain letter). */
export const PINATA_KEYS = "abcdefghijklmnñopqrstuvwxyz".split("");

/** The plain keyboard letter for a character: "á" → "a", "ü" → "u", but "ñ" stays "ñ". */
export function letterKey(ch: string): string {
  const lower = ch.toLowerCase();
  if (lower === "ñ") return "ñ";
  return lower.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Phrases that make a good Piñata word: 1–2 words, 3–12 letters, weighted, recently played last. */
export function pinataWords(pool: GameItem[], n: number, recent: ReadonlySet<string> = new Set()): GameItem[] {
  const fits = pool.filter((p) => {
    const target = scrambleTarget(p.es);
    const letters = target.replace(/ /g, "").length;
    return letters >= 3 && letters <= 12 && target.split(" ").length <= 2;
  });
  return weightedShuffle(fits.length >= n ? fits : pool, recent).slice(0, n);
}

/** The word as the learner sees it: guessed letters shown (with their accents), the rest as "_", spaces kept. */
export function pinataMask(target: string, guessed: ReadonlySet<string>): string[] {
  return target.split("").map((ch) => (ch === " " || guessed.has(letterKey(ch)) ? ch : "_"));
}

/** True when every letter of the target has been guessed. */
export function pinataSolved(target: string, guessed: ReadonlySet<string>): boolean {
  return !pinataMask(target, guessed).includes("_");
}

/* ---------- Fill the Gap ---------- */

/** A word of a phrase split into its leading punctuation ("¿"), the word itself, and trailing punctuation ("?"). */
type Token = { lead: string; word: string; trail: string };

function tokenize(es: string): Token[] {
  return es
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const match = raw.match(/^([¿¡"(]*)(.*?)([?!.,;:")]*)$/);
      return { lead: match?.[1] ?? "", word: match?.[2] ?? raw, trail: match?.[3] ?? "" };
    });
}

/** Phrases with at least 2 words: one can be blanked and the rest still gives a clue. */
export const hasGap = (item: GameItem) => tokenize(item.es).filter((t) => t.word.length >= 2).length >= 2;

/**
 * One Fill the Gap round: `chosen` with one word (2+ letters) replaced by a gap, and 4 lowercase word options.
 * `before` / `after` are the text around the gap. Wrong options are words from other phrases.
 */
export function gapRound(pool: GameItem[], chosen: GameItem) {
  const tokens = tokenize(chosen.es);
  const candidates = tokens.map((t, i) => ({ t, i })).filter(({ t }) => t.word.length >= 2);
  const { t: gap, i: gapIndex } = pick(candidates.length ? candidates : tokens.map((t, i) => ({ t, i })));
  const answer = gap.word.toLowerCase();

  const ownWords = new Set(tokens.map((t) => t.word.toLowerCase()));
  const otherWords = new Set(
    pool
      .filter((p) => p.es !== chosen.es)
      .flatMap((p) => tokenize(p.es).map((t) => t.word.toLowerCase()))
      .filter((w) => w.length >= 2 && !ownWords.has(w)),
  );
  const wrong = shuffle([...otherWords]).slice(0, 3);

  const show = (list: Token[]) => list.map((t) => t.lead + t.word + t.trail).join(" ");
  return {
    item: chosen,
    before: show(tokens.slice(0, gapIndex)) + (gapIndex > 0 ? " " : "") + gap.lead,
    after: gap.trail + (gapIndex < tokens.length - 1 ? " " : "") + show(tokens.slice(gapIndex + 1)),
    answer,
    options: shuffle([answer, ...wrong]),
  };
}

/* ---------- Sentence Builder ---------- */

/** Phrases with 3–7 words, weighted, recently played last (topped up with 2-word ones if there are too few). */
export function builderPhrases(pool: GameItem[], n: number, recent: ReadonlySet<string> = new Set()): GameItem[] {
  const wordCount = (p: GameItem) => scrambleTarget(p.es).split(" ").length;
  const long = pool.filter((p) => wordCount(p) >= 3 && wordCount(p) <= 7);
  const fits = long.length >= n ? long : pool.filter((p) => wordCount(p) >= 2 && wordCount(p) <= 7);
  return weightedShuffle(fits.length ? fits : pool, recent).slice(0, n);
}

/** The shuffled word tiles for a target (see scrambleTarget), plus one extra word from another phrase. */
export function builderTiles(target: string, pool: GameItem[]): string[] {
  const words = target.split(" ");
  const own = new Set(words);
  const extras = pool.flatMap((p) => scrambleTarget(p.es).split(" ")).filter((w) => w.length >= 2 && !own.has(w));
  const tiles = extras.length ? [...words, pick(extras)] : words;
  for (let i = 0; i < 10; i++) {
    const shuffled = shuffle(tiles);
    if (shuffled.slice(0, words.length).join(" ") !== target) return shuffled;
  }
  return [...tiles].reverse();
}

/* ---------- Pair Pop ---------- */

/** Pairs on one Pair Pop board. */
export const PAIR_BOARD_SIZE = 5;

/**
 * A Pair Pop board: up to `n` phrases (weighted, recently played last) with no repeated Spanish or English,
 * so every match is unambiguous. `left` is the Spanish column order, `right` the English column order.
 */
export function pairBoard(pool: GameItem[], n = PAIR_BOARD_SIZE, recent: ReadonlySet<string> = new Set()) {
  const chosen: GameItem[] = [];
  for (const item of weightedShuffle(pool, recent)) {
    if (chosen.length >= n) break;
    if (chosen.some((c) => c.en === item.en || c.es === item.es)) continue;
    chosen.push(item);
  }
  return { left: shuffle(chosen), right: shuffle(chosen) };
}
