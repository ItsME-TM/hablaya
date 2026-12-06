/** Builds a varied exercise sequence (Duolingo-style) from lesson or review items. */

export type DrillItem = { es: string; en: string; note?: string; lessonSlug?: string };

export type Exercise =
  | { id: string; kind: "speak"; item: DrillItem; intro: boolean }
  | { id: string; kind: "choose"; item: DrillItem; options: string[] }
  | { id: string; kind: "tiles"; item: DrillItem; tiles: string[] }
  | { id: string; kind: "listen"; item: DrillItem }
  | { id: string; kind: "match"; pairs: DrillItem[] };

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

/** Words of a phrase without Spanish punctuation, for word tiles. */
export function phraseWords(es: string): string[] {
  return es.replace(/[¿?¡!.,;:]/g, "").split(/\s+/).filter(Boolean);
}

let counter = 0;
const nextId = () => `ex${++counter}`;

function choose(item: DrillItem, pool: DrillItem[]): Exercise {
  const others = [...new Set(shuffle(pool.filter((p) => p.es !== item.es)).map((p) => p.es))].slice(0, 3);
  return { id: nextId(), kind: "choose", item, options: shuffle([item.es, ...others]) };
}

function tiles(item: DrillItem, pool: DrillItem[], hard = false): Exercise {
  const words = phraseWords(item.es);
  const own = new Set(words.map((w) => w.toLowerCase()));
  const extra = shuffle(pool.flatMap((p) => phraseWords(p.es)).filter((w) => !own.has(w.toLowerCase())));
  const distractors = [...new Set(extra)].slice(0, hard ? 5 : Math.min(3, Math.max(2, 6 - words.length)));
  return { id: nextId(), kind: "tiles", item, tiles: shuffle([...words, ...distractors]) };
}

/** Recall with no multiple choice: say it from memory, write what you hear, or build it from many tiles. */
function recall(item: DrillItem, pool: DrillItem[]): Exercise {
  const kinds: Exercise["kind"][] = ["speak", "speak", "listen"];
  if (phraseWords(item.es).length >= 2) kinds.push("tiles");
  const kind = pick(kinds);
  if (kind === "tiles") return tiles(item, pool, true);
  if (kind === "listen") return { id: nextId(), kind: "listen", item };
  return { id: nextId(), kind: "speak", item, intro: false };
}

/** First-time lessons end by recalling this many phrases from memory. */
export const CLOSED_BOOK_COUNT = 3;

/** Closed-book recall: say it from the English, or write what you hear. No options, no tiles, no peeking. */
function closedBook(item: DrillItem): Exercise {
  if (pick([true, false])) return { id: nextId(), kind: "listen", item };
  return { id: nextId(), kind: "speak", item, intro: false };
}

/** How a lesson is practised at each crown level. */
export type LessonMode = "learn" | "practice" | "challenge";
export const lessonMode = (crowns: number): LessonMode => (crowns <= 0 ? "learn" : crowns < 3 ? "practice" : "challenge");

/** A random practice exercise for an item the learner has already met. */
function quiz(item: DrillItem, pool: DrillItem[], allowSpeak: boolean): Exercise {
  const kinds: Exercise["kind"][] = ["choose", "listen"];
  if (phraseWords(item.es).length >= 2) kinds.push("tiles", "tiles");
  if (allowSpeak) kinds.push("speak");
  const kind = pick(kinds);
  if (kind === "choose") return choose(item, pool);
  if (kind === "tiles") return tiles(item, pool);
  if (kind === "listen") return { id: nextId(), kind: "listen", item };
  return { id: nextId(), kind: "speak", item, intro: false };
}

/**
 * Lesson. It gets harder each time the learner comes back (crowns = times completed):
 * - learn (0 crowns): introduce each phrase by speaking it, mix in a quiz after every two phrases, then a
 *   closed-book round: recall CLOSED_BOOK_COUNT phrases from English with nothing shown (retrieval, not rereading);
 * - practice (1–2): no introductions, a random exercise per phrase in shuffled order;
 * - challenge (3+): recall only (speak from memory, listening, many tiles), no multiple choice.
 * Every mode finishes with a match-the-pairs round.
 */
export function buildLessonExercises(items: DrillItem[], pool: DrillItem[], crowns = 0): Exercise[] {
  const all = pool.length >= 4 ? pool : [...pool, ...items];
  const mode = lessonMode(crowns);
  if (mode !== "learn") {
    const out = shuffle(items).map((item) => (mode === "challenge" ? recall(item, all) : quiz(item, all, true)));
    if (items.length >= 3) out.push({ id: nextId(), kind: "match", pairs: shuffle(items).slice(0, 5) });
    return out;
  }
  const out: Exercise[] = [];
  items.forEach((item, i) => {
    out.push({ id: nextId(), kind: "speak", item, intro: true });
    if (i % 2 === 1) out.push(quiz(pick([items[i - 1], item]), all, false));
  });
  for (const item of shuffle(items).slice(0, CLOSED_BOOK_COUNT)) out.push(closedBook(item));
  if (items.length >= 3) out.push({ id: nextId(), kind: "match", pairs: shuffle(items).slice(0, 5) });
  return out;
}

/**
 * Legendary: the hardest run of a mastered lesson. Every phrase twice, recall only (no multiple choice,
 * no match round to rest on), in shuffled order.
 */
export function buildLegendaryExercises(items: DrillItem[], pool: DrillItem[]): Exercise[] {
  const all = pool.length >= 4 ? pool : [...pool, ...items];
  return shuffle([...items, ...items]).map((item) => recall(item, all));
}

/** Review: recall-focused, a random exercise type per due word, then a match round. */
export function buildReviewExercises(items: DrillItem[], pool: DrillItem[]): Exercise[] {
  const all = pool.length >= 4 ? pool : [...pool, ...items];
  const out = items.map((item) => quiz(item, all, true));
  if (items.length >= 4) out.push({ id: nextId(), kind: "match", pairs: shuffle(items).slice(0, 5) });
  return out;
}

/**
 * Placement: `perGroup` recognition questions per group (a lesson or a whole unit), in path order.
 * A group can bring its own pool so the wrong answers match its level.
 */
export function buildPlacementExercises(
  groups: { slug: string; items: DrillItem[]; pool?: DrillItem[] }[],
  pool: DrillItem[],
  perGroup = 2,
): Exercise[] {
  return groups.flatMap((g) =>
    shuffle(g.items)
      .slice(0, perGroup)
      .map((it) => {
        const item = { ...it, lessonSlug: g.slug };
        const from = g.pool ?? pool;
        return phraseWords(item.es).length >= 2 && Math.random() < 0.5 ? tiles(item, from) : choose(item, from);
      }),
  );
}
