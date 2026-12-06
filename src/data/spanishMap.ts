/**
 * The big-picture map of Spanish ("Map it first"): the main parts of the language, what each is, WHY it works the
 * way it does, a hook to English, and which units teach it. `MAP_LINKS` are the arrows between the parts.
 * Unit numbers are 1-based, like /learn/guide/<n>.
 */
export type MapPart = {
  id: string;
  emoji: string;
  title: string;
  what: string;
  why: string;
  hook: string;
  example: { es: string; en: string };
  units: number[];
};

export const MAP_PARTS: MapPart[] = [
  {
    id: "sounds",
    emoji: "🔊",
    title: "Sounds & spelling",
    what: "Five vowels that always sound the same: a, e, i, o, u.",
    why: "Spanish spelling follows the sound, so once you know the letters you can read any word aloud.",
    hook: "The vowels sound like the start of 'ah, eh, ee, oh, oo'.",
    example: { es: "¡Hola!", en: "Hello! (the h is silent)" },
    units: [1],
  },
  {
    id: "nouns",
    emoji: "📦",
    title: "Nouns & gender",
    what: "Every noun is masculine or feminine: el libro, la mesa.",
    why: "It comes from Latin. Most -o words are masculine and most -a words feminine, so the ending usually tells you.",
    hook: "Like 'actor / actress' in English, but for every noun.",
    example: { es: "la mano", en: "the hand (an exception: -o but feminine)" },
    units: [2, 4],
  },
  {
    id: "articles",
    emoji: "🏷️",
    title: "Articles",
    what: "'The' and 'a' change with the noun: el, la, los, las · un, una.",
    why: "They repeat the noun's gender and number, so the listener hears both before the noun even arrives.",
    hook: "Like 'a' vs 'an' in English: the next word decides.",
    example: { es: "los zapatos", en: "the shoes" },
    units: [4],
  },
  {
    id: "adjectives",
    emoji: "🎨",
    title: "Adjectives",
    what: "Describing words usually come after the noun and match it.",
    why: "Spanish puts the thing first, then describes it, and the matching endings tie the description to the thing.",
    hook: "Like 'attorney general' or 'something blue': the noun first.",
    example: { es: "la casa blanca", en: "the white house" },
    units: [3, 4],
  },
  {
    id: "pronouns",
    emoji: "🙋",
    title: "People words",
    what: "yo, tú, él, ella, nosotros, ellos… and later me, te, lo, la.",
    why: "They're often dropped, because the verb ending already says who: hablo can only be 'I speak'.",
    hook: "Like how 'am' already tells you it's 'I' in English.",
    example: { es: "Hablo español", en: "I speak Spanish (no 'yo' needed)" },
    units: [1, 3, 20],
  },
  {
    id: "verbs",
    emoji: "⚙️",
    title: "Verbs",
    what: "Three families: -ar, -er, -ir. The ending changes for who is doing it.",
    why: "The ending carries the person, which is why Spanish can skip pronouns and still be clear.",
    hook: "English does it once (I walk / he walks). Spanish does it for every person.",
    example: { es: "como, comes, come", en: "I eat, you eat, he/she eats" },
    units: [5, 6],
  },
  {
    id: "ser-estar",
    emoji: "⚖️",
    title: "Ser vs estar",
    what: "Two verbs for 'to be': ser for what something is, estar for how or where it is.",
    why: "Spanish separates identity (lasting) from state and place (changing). Ask: is it what it is, or how it is right now?",
    hook: "ser ≈ 'essence', estar ≈ 'state' and 'station' (where you are).",
    example: { es: "Soy alto, pero estoy cansado", en: "I'm tall, but I'm tired" },
    units: [3, 5],
  },
  {
    id: "time",
    emoji: "⏳",
    title: "Time (tenses)",
    what: "The verb ending also shows when: past, present, future, would, and wishes (subjunctive).",
    why: "Each tense is a set of endings on the same verb, so learning one verb's endings unlocks all regular verbs.",
    hook: "Like walk → walked → will walk, but in the ending instead of extra words.",
    example: { es: "hablé · hablo · hablaré", en: "I spoke · I speak · I will speak" },
    units: [14, 15, 19, 23, 25, 26, 27, 31, 32],
  },
  {
    id: "questions",
    emoji: "❓",
    title: "Questions",
    what: "Question words (qué, dónde, cuándo, cuánto) and the upside-down ¿ at the start.",
    why: "Word order often stays the same as a statement, so the ¿ and your rising voice do the work.",
    hook: "qué ≈ 'what', cuándo ≈ 'when', dónde ≈ 'where' (think 'yonder').",
    example: { es: "¿Dónde está el baño?", en: "Where is the bathroom?" },
    units: [1, 6],
  },
  {
    id: "sentence",
    emoji: "🧱",
    title: "Building a sentence",
    what: "Usually like English: who + verb + what. 'No' goes right before the verb.",
    why: "Because the verb carries so much, everything else hangs around it. Put no in front and the whole thing flips.",
    hook: "'No hablo' is just 'not speak-I': no comes before the verb.",
    example: { es: "No tengo tiempo", en: "I don't have time" },
    units: [6, 24],
  },
];

/** The arrows: how one part shapes another. */
export const MAP_LINKS: { from: string; to: string; label: string }[] = [
  { from: "sounds", to: "nouns", label: "lets you read and say every word" },
  { from: "nouns", to: "articles", label: "decide which el / la / los / las" },
  { from: "nouns", to: "adjectives", label: "decide the adjective's ending" },
  { from: "pronouns", to: "verbs", label: "pick the verb ending" },
  { from: "verbs", to: "ser-estar", label: "two special verbs for 'to be'" },
  { from: "verbs", to: "time", label: "change the ending to show when" },
  { from: "verbs", to: "sentence", label: "are the centre of every sentence" },
  { from: "questions", to: "sentence", label: "turn a sentence into a question" },
  { from: "articles", to: "sentence", label: "build the noun part" },
];

export function mapPartById(id: string): MapPart | undefined {
  return MAP_PARTS.find((part) => part.id === id);
}
