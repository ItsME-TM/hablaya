/**
 * Verb Gym: a small Spanish conjugation engine plus the round builder and answer checker for the game.
 * Pure functions, used by the browser and the unit tests (plain Node), so imports keep their extensions.
 *
 * Persons follow Latin-American usage (no vosotros): yo, tú, él/ella/usted, nosotros, ellos/ellas/ustedes.
 * Regular forms come from the endings below; stem changes and spelling changes are rules; true irregulars
 * list only the forms that break the rules.
 */

export type Tense = "present" | "preterite" | "imperfect" | "future";
export const TENSES: { id: Tense; label: string; en: string }[] = [
  { id: "present", label: "Present", en: "now / usually" },
  { id: "preterite", label: "Past", en: "finished past (preterite)" },
  { id: "imperfect", label: "Used to", en: "ongoing past (imperfect)" },
  { id: "future", label: "Future", en: "will" },
];
export const tenseById = (id: Tense) => TENSES.find((t) => t.id === id)!;

/** 0 yo · 1 tú · 2 él/ella/usted · 3 nosotros · 4 ellos/ellas/ustedes */
export type Person = 0 | 1 | 2 | 3 | 4;
export const PERSONS: { es: string; en: string }[] = [
  { es: "yo", en: "I" },
  { es: "tú", en: "you" },
  { es: "él / ella", en: "he / she" },
  { es: "nosotros", en: "we" },
  { es: "ellos / ellas", en: "they" },
];

/** Five forms, in PERSONS order. `null` = use the regular rule for that person. */
type Forms = readonly (string | null)[];

export type Verb = {
  inf: string;
  en: string;
  /** Present-tense stem change in every form except nosotros (o→ue, e→ie, e→i, u→ue for jugar). */
  stem?: "ie" | "ue" | "i";
  /** Future stem when it isn't the infinitive (tendr-, har-…). */
  fut?: string;
  /** Forms that break the rules, per tense. */
  over?: Partial<Record<Tense, Forms>>;
  /** Short teaching note shown when the learner misses an irregular form. */
  note?: string;
};

const ENDINGS: Record<Exclude<Tense, "future">, Record<"ar" | "er" | "ir", readonly string[]>> = {
  present: { ar: ["o", "as", "a", "amos", "an"], er: ["o", "es", "e", "emos", "en"], ir: ["o", "es", "e", "imos", "en"] },
  preterite: { ar: ["é", "aste", "ó", "amos", "aron"], er: ["í", "iste", "ió", "imos", "ieron"], ir: ["í", "iste", "ió", "imos", "ieron"] },
  imperfect: { ar: ["aba", "abas", "aba", "ábamos", "aban"], er: ["ía", "ías", "ía", "íamos", "ían"], ir: ["ía", "ías", "ía", "íamos", "ían"] },
};
const FUTURE_ENDINGS = ["é", "ás", "á", "emos", "án"] as const;

export const VERBS: Verb[] = [
  // Regular -ar
  { inf: "hablar", en: "to speak" },
  { inf: "trabajar", en: "to work" },
  { inf: "estudiar", en: "to study" },
  { inf: "comprar", en: "to buy" },
  { inf: "necesitar", en: "to need" },
  { inf: "escuchar", en: "to listen" },
  { inf: "viajar", en: "to travel" },
  { inf: "cocinar", en: "to cook" },
  { inf: "bailar", en: "to dance" },
  { inf: "llamar", en: "to call" },
  { inf: "tomar", en: "to take / to drink" },
  { inf: "llegar", en: "to arrive" },
  { inf: "buscar", en: "to look for" },
  // Regular -er / -ir
  { inf: "comer", en: "to eat" },
  { inf: "beber", en: "to drink" },
  { inf: "aprender", en: "to learn" },
  { inf: "vender", en: "to sell" },
  { inf: "correr", en: "to run" },
  { inf: "vivir", en: "to live" },
  { inf: "escribir", en: "to write" },
  { inf: "abrir", en: "to open" },
  { inf: "recibir", en: "to receive" },
  { inf: "leer", en: "to read", over: { preterite: [null, "leíste", "leyó", "leímos", "leyeron"] }, note: "In the past, the i between vowels becomes y: leyó, leyeron." },
  // Stem changers
  { inf: "pensar", en: "to think", stem: "ie" },
  { inf: "cerrar", en: "to close", stem: "ie" },
  { inf: "empezar", en: "to start", stem: "ie" },
  { inf: "preferir", en: "to prefer", stem: "ie" },
  { inf: "sentir", en: "to feel", stem: "ie" },
  { inf: "volver", en: "to come back", stem: "ue" },
  { inf: "encontrar", en: "to find", stem: "ue" },
  { inf: "dormir", en: "to sleep", stem: "ue" },
  { inf: "jugar", en: "to play", stem: "ue" },
  { inf: "pedir", en: "to ask for / to order", stem: "i" },
  { inf: "repetir", en: "to repeat", stem: "i" },
  {
    inf: "querer",
    en: "to want",
    stem: "ie",
    fut: "querr",
    over: { preterite: ["quise", "quisiste", "quiso", "quisimos", "quisieron"] },
    note: "Irregular past stem quis-, future stem querr-.",
  },
  {
    inf: "poder",
    en: "to be able to",
    stem: "ue",
    fut: "podr",
    over: { preterite: ["pude", "pudiste", "pudo", "pudimos", "pudieron"] },
    note: "Irregular past stem pud-, future stem podr-.",
  },
  // True irregulars
  {
    inf: "ser",
    en: "to be (who / what)",
    over: {
      present: ["soy", "eres", "es", "somos", "son"],
      preterite: ["fui", "fuiste", "fue", "fuimos", "fueron"],
      imperfect: ["era", "eras", "era", "éramos", "eran"],
    },
    note: "Ser is fully irregular. Its past is the same as ir's: fui, fuiste, fue…",
  },
  {
    inf: "estar",
    en: "to be (where / how)",
    over: {
      present: ["estoy", "estás", "está", "estamos", "están"],
      preterite: ["estuve", "estuviste", "estuvo", "estuvimos", "estuvieron"],
    },
    note: "Estar: -oy in yo, accents on está/están, past stem estuv-.",
  },
  {
    inf: "ir",
    en: "to go",
    over: {
      present: ["voy", "vas", "va", "vamos", "van"],
      preterite: ["fui", "fuiste", "fue", "fuimos", "fueron"],
      imperfect: ["iba", "ibas", "iba", "íbamos", "iban"],
    },
    note: "Ir is fully irregular: voy, fui, iba.",
  },
  {
    inf: "tener",
    en: "to have",
    fut: "tendr",
    over: {
      present: ["tengo", "tienes", "tiene", null, "tienen"],
      preterite: ["tuve", "tuviste", "tuvo", "tuvimos", "tuvieron"],
    },
    note: "Tener: yo tengo, e→ie elsewhere, past stem tuv-, future stem tendr-.",
  },
  {
    inf: "hacer",
    en: "to do / to make",
    fut: "har",
    over: { present: ["hago", null, null, null, null], preterite: ["hice", "hiciste", "hizo", "hicimos", "hicieron"] },
    note: "Hacer: yo hago, past stem hic- (hizo with z), future stem har-.",
  },
  {
    inf: "decir",
    en: "to say",
    fut: "dir",
    over: {
      present: ["digo", "dices", "dice", null, "dicen"],
      preterite: ["dije", "dijiste", "dijo", "dijimos", "dijeron"],
    },
    note: "Decir: yo digo, e→i elsewhere, past stem dij- (dijeron, not dijieron), future stem dir-.",
  },
  {
    inf: "venir",
    en: "to come",
    fut: "vendr",
    over: {
      present: ["vengo", "vienes", "viene", null, "vienen"],
      preterite: ["vine", "viniste", "vino", "vinimos", "vinieron"],
    },
    note: "Venir: yo vengo, e→ie elsewhere, past stem vin-, future stem vendr-.",
  },
  {
    inf: "poner",
    en: "to put",
    fut: "pondr",
    over: { present: ["pongo", null, null, null, null], preterite: ["puse", "pusiste", "puso", "pusimos", "pusieron"] },
    note: "Poner: yo pongo, past stem pus-, future stem pondr-.",
  },
  {
    inf: "salir",
    en: "to go out",
    fut: "saldr",
    over: { present: ["salgo", null, null, null, null] },
    note: "Salir: yo salgo, future stem saldr-. The past is regular.",
  },
  {
    inf: "saber",
    en: "to know (facts)",
    fut: "sabr",
    over: { present: ["sé", null, null, null, null], preterite: ["supe", "supiste", "supo", "supimos", "supieron"] },
    note: "Saber: yo sé, past stem sup-, future stem sabr-.",
  },
  {
    inf: "dar",
    en: "to give",
    over: { present: ["doy", null, null, null, null], preterite: ["di", "diste", "dio", "dimos", "dieron"] },
    note: "Dar: yo doy, and its past uses -er endings without accents: di, dio.",
  },
  {
    inf: "ver",
    en: "to see",
    over: {
      present: ["veo", null, null, null, null],
      preterite: ["vi", "viste", "vio", "vimos", "vieron"],
      imperfect: ["veía", "veías", "veía", "veíamos", "veían"],
    },
    note: "Ver: yo veo, past vi/vio with no accents, imperfect keeps the e: veía.",
  },
];

export const verbByInf = (inf: string) => VERBS.find((v) => v.inf === inf) ?? null;

const STEM_VOWEL = { ie: "e", ue: "o", i: "e" } as const;

/** Replaces the last `from` vowel in a stem (pens → piens, encontr → encuentr). */
function changeLast(stem: string, from: string, to: string): string {
  const i = stem.lastIndexOf(from);
  return i < 0 ? stem : stem.slice(0, i) + to + stem.slice(i + 1);
}

function presentStem(v: Verb, stem: string, person: Person): string {
  if (!v.stem || person === 3) return stem;
  if (v.inf === "jugar") return changeLast(stem, "u", "ue");
  return changeLast(stem, STEM_VOWEL[v.stem], v.stem);
}

/** Preterite stem: -ir stem changers shift e→i / o→u in él and ellos; -car/-gar/-zar respell yo. */
function preteriteStem(v: Verb, stem: string, ending: "ar" | "er" | "ir", person: Person): string {
  if (ending === "ir" && v.stem && (person === 2 || person === 4)) {
    return v.stem === "ue" ? changeLast(stem, "o", "u") : changeLast(stem, "e", "i");
  }
  if (person === 0 && ending === "ar") {
    if (stem.endsWith("c")) return stem.slice(0, -1) + "qu";
    if (stem.endsWith("g")) return stem + "u";
    if (stem.endsWith("z")) return stem.slice(0, -1) + "c";
  }
  return stem;
}

/** The conjugated form of a verb, e.g. conjugate(comer, "preterite", 3) → "comimos". */
export function conjugate(v: Verb, tense: Tense, person: Person): string {
  const own = v.over?.[tense]?.[person];
  if (own) return own;
  if (tense === "future") return (v.fut ?? v.inf) + FUTURE_ENDINGS[person];
  const ending = v.inf.slice(-2) as "ar" | "er" | "ir";
  const stem = v.inf.slice(0, -2);
  const end = ENDINGS[tense][ending][person];
  if (tense === "present") return presentStem(v, stem, person) + end;
  if (tense === "preterite") return preteriteStem(v, stem, ending, person) + end;
  return stem + end;
}

/** The form a learner would get by just swapping endings (no stem or spelling rules). */
function plainForm(v: Verb, tense: Tense, person: Person): string {
  if (tense === "future") return v.inf + FUTURE_ENDINGS[person];
  return v.inf.slice(0, -2) + ENDINGS[tense][v.inf.slice(-2) as "ar" | "er" | "ir"][person];
}

/** True when the form doesn't follow the plain endings (stem change, spelling change or irregular). */
export function isIrregular(v: Verb, tense: Tense, person: Person): boolean {
  return conjugate(v, tense, person) !== plainForm(v, tense, person);
}

/** A one-line tip explaining how the form is built, shown after a miss. */
export function explain(v: Verb, tense: Tense, person: Person): string {
  const form = conjugate(v, tense, person);
  if (v.over?.[tense]?.[person] || (tense === "future" && v.fut)) return v.note ?? `Irregular form: ${form}.`;
  if (tense === "present" && v.stem && person !== 3) return `Stem change ${v.inf === "jugar" ? "u" : STEM_VOWEL[v.stem]}→${v.stem} in every form except nosotros: ${form}.`;
  if (tense === "preterite" && isIrregular(v, tense, person)) {
    if (person === 0) return `Spelling change in yo to keep the sound: ${form}.`;
    return `-ir stem changers shift ${v.stem === "ue" ? "o→u" : "e→i"} in él and ellos: ${form}.`;
  }
  if (tense === "future") return `Future: the whole infinitive + ${FUTURE_ENDINGS[person]} → ${form}.`;
  const ending = v.inf.slice(-2);
  const end = ENDINGS[tense][ending as "ar" | "er" | "ir"][person];
  return `Regular -${ending}: drop -${ending}, add -${end} → ${form}.`;
}

/** Lowercase, trim, collapse spaces; keeps accents. */
const clean = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** Strips accents but keeps ñ (ñ is a different letter, not an accent). */
const bare = (s: string) => clean(s).replace(/ñ/g, "\u0000").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\u0000/g, "ñ");

/** "right" = exact; "accent" = right letters but an accent is missing or wrong; "wrong" otherwise. */
export type Verdict = "right" | "accent" | "wrong";
export function checkForm(answer: string, typed: string): Verdict {
  // A pronoun typed in front is fine ("yo hablo").
  const t = clean(typed).replace(/^(yo|tú|tu|él|el|ella|usted|nosotros|nosotras|ellos|ellas|ustedes)\s+/, "");
  if (t === clean(answer)) return "right";
  if (bare(t) === bare(answer)) return "accent";
  return "wrong";
}

export type VerbRound = { verb: Verb; tense: Tense; person: Person; answer: string };

/**
 * Picks the next round from the chosen tenses: avoids the last few verbs, and leans towards irregular
 * forms a little (they're what learners need to drill).
 */
export function verbRound(tenses: readonly Tense[], recent: readonly string[] = [], rand = Math.random): VerbRound {
  const use = tenses.length ? tenses : (["present"] as const);
  const fresh = VERBS.filter((v) => !recent.includes(v.inf));
  const pool = fresh.length ? fresh : VERBS;
  let best: VerbRound | null = null;
  for (let tries = 0; tries < 3; tries++) {
    const verb = pool[Math.floor(rand() * pool.length)];
    const tense = use[Math.floor(rand() * use.length)];
    const person = Math.floor(rand() * PERSONS.length) as Person;
    best = { verb, tense, person, answer: conjugate(verb, tense, person) };
    if (isIrregular(verb, tense, person) || rand() < 0.5) break;
  }
  return best!;
}

/** Accented letters the learner may not have on their keyboard. */
export const ACCENT_KEYS = ["á", "é", "í", "ó", "ú", "ñ"] as const;
