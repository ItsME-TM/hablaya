/**
 * Memory hooks ("Hook it to what you know"): for each Spanish phrase, find links to English the learner already
 * knows, so a new word has somewhere to attach.
 * - cognate: the Spanish word looks like a word in its own English translation (rápido → rapid);
 * - hook: a hand-written link for useful words that aren't obvious (biblioteca → bibliography);
 * - false friend: a word that looks English but means something else (embarazada ≠ embarrassed).
 * Pure: no React, no browser APIs.
 */
import { levenshtein, normalize } from "./score.ts";

export type HookKind = "cognate" | "hook" | "falseFriend";
export type MemoryHook = { word: string; text: string; kind: HookKind };

/** At most this many hooks per phrase, so the card stays readable. */
export const MAX_HOOKS = 2;
/** Shorter words (el, de, con, ...) are skipped: too many accidental look-alikes. */
const MIN_WORD_LENGTH = 4;
/** Two words count as look-alikes when the edits needed are at most this share of the longer word. */
const COGNATE_MAX_DISTANCE = 0.34;

/** Spanish endings and the English endings they usually become (nación → nation, ciudad → city). */
const ENDING_SWAPS: [string, string][] = [
  ["cion", "tion"],
  ["sion", "sion"],
  ["idad", "ity"],
  ["dad", "ty"],
  ["mente", "ly"],
  ["oso", "ous"],
  ["osa", "ous"],
  ["ico", "ic"],
  ["ica", "ic"],
  ["ivo", "ive"],
  ["iva", "ive"],
  ["ario", "ary"],
  ["ista", "ist"],
  ["ismo", "ism"],
  ["ante", "ant"],
  ["ente", "ent"],
  ["ar", ""],
  ["er", ""],
  ["ir", ""],
  ["o", ""],
  ["a", ""],
  ["e", ""],
];

/**
 * Hand-written hooks for common words with no obvious look-alike in their translation.
 * Keys are normalized (lowercase, no accents).
 */
const HOOKS: Record<string, string> = {
  biblioteca: "library → think bibliography (a list of books)",
  libro: "book → think library",
  libreria: "bookshop → also from libro (book)",
  caro: "expensive → a car with a huge price tag",
  barato: "cheap → a bargain",
  mano: "hand → manual work, manicure",
  agua: "water → aquarium, aqua",
  sol: "sun → solar panel",
  luna: "moon → lunar",
  mar: "sea → marine, submarine",
  tierra: "earth / land → terrain, territory",
  ciudad: "city → civic, citizen",
  casa: "house → casino (literally a little house)",
  comer: "to eat → come and eat; comida (food), comedor (dining room)",
  comida: "food → from comer (to eat)",
  beber: "to drink → beverage",
  bebida: "drink → beverage",
  dormir: "to sleep → dormitory (where you sleep)",
  escribir: "to write → scribe, script",
  leer: "to read → lecture, legible",
  vivir: "to live → vivid, survive",
  vivo: "I live → vivid",
  trabajo: "work → think 'travail' (hard work)",
  padre: "father → paternal",
  madre: "mother → maternal",
  hermano: "brother → think 'her man' is a brother",
  tiempo: "time / weather → tempo",
  mundo: "world → mundane (worldly)",
  cielo: "sky → ceiling (the sky of a room)",
  cuerpo: "body → corpse, corporal",
  diente: "tooth → dentist",
  dientes: "teeth → dentist",
  nariz: "nose → nasal",
  pie: "foot → pedal, pedestrian",
  cabeza: "head → a cabbage-shaped head",
  dinero: "money → dinar (a coin)",
  pagar: "to pay → pay",
  vender: "to sell → vendor",
  mercado: "market → mercantile, merchant",
  aprender: "to learn → apprentice",
  aprendiendo: "learning → apprentice",
  saber: "to know (facts) → savvy",
  pensar: "to think → pensive",
  sentir: "to feel → sentiment",
  mirar: "to look → mirror",
  ver: "to see → vision, view",
  cantar: "to sing → chant",
  correr: "to run → courier, current",
  volar: "to fly → volatile",
  salir: "to leave / go out → think 'sally forth'",
  salida: "exit → from salir (to go out)",
  entrar: "to enter → enter",
  abrir: "to open → aperture",
  cocina: "kitchen → cuisine",
  ventana: "window → ventilation",
  puerta: "door → portal, port",
  coche: "car → coach",
  avion: "plane → aviation",
  arbol: "tree → arbor, arboretum",
  flor: "flower → floral, florist",
  verde: "green → verdant",
  rojo: "red → rouge",
  blanco: "white → blank (a white page)",
  azul: "blue → azure",
  grande: "big → grand",
  nuevo: "new → novel, novice",
  feliz: "happy → felicity",
  bueno: "good → bonus",
  malo: "bad → malicious",
  noche: "night → nocturnal",
  dia: "day → diary",
  ano: "year → annual (careful: año needs the ñ!)",
  primero: "first → primary",
  ultimo: "last → ultimate",
  amigo: "friend → amicable",
  amor: "love → amorous",
  vida: "life → vital, vitamin",
  hambre: "hunger → think 'I'm hungry for a hamburger'",
  izquierda: "left → sounds like 'is key air', the key on your left",
  derecha: "right → direct (straight and right)",
  cerca: "near → circle (close around you)",
  lejos: "far → think 'leagues away'",
  hablar: "to speak → think 'blab'",
  necesito: "I need → necessary",
  ayuda: "help → aid",
  entiendo: "I understand → I 'intend' to get it",
  despacio: "slowly → 'de-space' your words",
  gusto: "pleasure / taste → gusto, disgust",
  llamo: "I call (myself) → call",
  cuenta: "bill / account → count",
  cuesta: "it costs → cost",
  accion: "share (stocks) / action",
  ganancia: "profit → gain",
  perdida: "loss → perdition (lost)",
};

/** Words that look English but mean something else. Keys normalized. */
const FALSE_FRIENDS: Record<string, string> = {
  embarazada: "means pregnant, not embarrassed (that's avergonzada)",
  exito: "means success, not exit (that's salida)",
  libreria: "means bookshop, not library (that's biblioteca)",
  actual: "means current / present-day, not actual (that's real)",
  actualmente: "means currently, not actually (that's en realidad)",
  realizar: "means to carry out, not to realize (that's darse cuenta)",
  constipado: "means having a cold, not constipated",
  sensible: "means sensitive, not sensible (that's sensato)",
  molestar: "means to bother, nothing worse",
  asistir: "means to attend, not to assist (that's ayudar)",
  carpeta: "means folder, not carpet (that's alfombra)",
  recordar: "means to remember, not to record (that's grabar)",
  ropa: "means clothes, not rope (that's cuerda)",
  sopa: "means soup, not soap (that's jabón)",
  largo: "means long, not large (that's grande)",
  contestar: "means to answer, not to contest",
  introducir: "means to insert, not to introduce a person (that's presentar)",
};

/** Accidental look-alikes the automatic finder would otherwise suggest (haré = I will do, not "hard"). */
const NOT_COGNATES = new Set(["hare", "tengo", "come", "once", "pan", "red", "sale", "dime"]);

/** Turns a Spanish word into a few English-looking candidates by swapping its ending. */
function englishCandidates(word: string): string[] {
  const candidates = new Set([word]);
  for (const [spanishEnd, englishEnd] of ENDING_SWAPS) {
    if (word.endsWith(spanishEnd) && word.length - spanishEnd.length >= 3) {
      candidates.add(word.slice(0, -spanishEnd.length) + englishEnd);
    }
  }
  // Spanish adds an "e" before s + consonant: estudiante → student, especial → special.
  if (/^es[^aeiou]/.test(word)) candidates.add(word.slice(1));
  return [...candidates];
}

/** True when a Spanish word and an English word look like the same word. */
export function looksAlike(spanish: string, english: string): boolean {
  if (spanish.length < MIN_WORD_LENGTH || english.length < MIN_WORD_LENGTH) return false;
  return englishCandidates(spanish).some((candidate) => {
    if (candidate.length < 3) return false;
    const longer = Math.max(candidate.length, english.length);
    const nearlySame = levenshtein(candidate, english) / longer <= COGNATE_MAX_DISTANCE;
    // A shared start keeps out accidental matches (e.g. "tengo" / "long").
    return nearlySame && candidate.slice(0, 2) === english.slice(0, 2);
  });
}

function words(text: string): string[] {
  return normalize(text).split(" ").filter(Boolean);
}

/** The memory hooks for one phrase: false friends first (they matter most), then hand-written hooks, then cognates. */
export function findHooks(item: { es: string; en: string }): MemoryHook[] {
  const englishWords = words(item.en);
  const found: MemoryHook[] = [];
  const seen = new Set<string>();

  for (const word of words(item.es)) {
    if (seen.has(word)) continue;
    seen.add(word);
    if (FALSE_FRIENDS[word]) {
      found.unshift({ word, text: FALSE_FRIENDS[word], kind: "falseFriend" });
      continue;
    }
    if (HOOKS[word]) {
      found.push({ word, text: HOOKS[word], kind: "hook" });
      continue;
    }
    if (NOT_COGNATES.has(word)) continue;
    // A word spelled the same in both (sofa, internet, place names) needs no hook.
    const twin = englishWords.find((english) => english !== word && looksAlike(word, english));
    if (twin) found.push({ word, text: `looks like English “${twin}”`, kind: "cognate" });
  }
  return found.slice(0, MAX_HOOKS);
}

/** The Spanish words, as they're written in the phrase (with accents), for showing a hook's word nicely. */
export function displayWord(phrase: string, normalizedWord: string): string {
  const original = phrase.replace(/[¿?¡!.,;:"()]/g, " ").split(/\s+/).find((w) => normalize(w) === normalizedWord);
  return original ?? normalizedWord;
}
