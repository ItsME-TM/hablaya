/**
 * "El or La?": noun gender practice. A built-in list (with the famous exceptions) plus any single
 * el/la nouns from the learner's own phrases. Pure functions, loadable by the Node tests.
 */

import type { GameItem } from "./games.ts";

export type Article = "el" | "la";
export type Noun = { word: string; article: Article; en: string };

/** [word, article, English]. The tricky ones are deliberately over-represented: that's what needs drilling. */
const RAW: [string, Article, string][] = [
  // Follows the -o / -a rule
  ["libro", "el", "book"], ["perro", "el", "dog"], ["vaso", "el", "glass"], ["dinero", "el", "money"],
  ["trabajo", "el", "work"], ["cielo", "el", "sky"], ["queso", "el", "cheese"], ["baño", "el", "bathroom"],
  ["casa", "la", "house"], ["playa", "la", "beach"], ["ventana", "la", "window"], ["puerta", "la", "door"],
  ["manzana", "la", "apple"], ["semana", "la", "week"], ["cerveza", "la", "beer"], ["silla", "la", "chair"],
  // Endings that are reliably feminine
  ["ciudad", "la", "city"], ["verdad", "la", "truth"], ["universidad", "la", "university"], ["libertad", "la", "freedom"],
  ["canción", "la", "song"], ["estación", "la", "station"], ["lección", "la", "lesson"], ["televisión", "la", "television"],
  ["costumbre", "la", "custom"], ["actitud", "la", "attitude"],
  // Exceptions to -o / -a
  ["día", "el", "day"], ["mapa", "el", "map"], ["problema", "el", "problem"], ["idioma", "el", "language"],
  ["tema", "el", "topic"], ["sistema", "el", "system"], ["programa", "el", "program"], ["clima", "el", "climate"],
  ["planeta", "el", "planet"], ["sofá", "el", "sofa"], ["mano", "la", "hand"], ["foto", "la", "photo"],
  ["moto", "la", "motorbike"], ["radio", "la", "radio"], ["agua", "el", "water"],
  // -e and consonants: you just have to know them
  ["noche", "la", "night"], ["leche", "la", "milk"], ["gente", "la", "people"], ["clase", "la", "class"],
  ["llave", "la", "key"], ["calle", "la", "street"], ["carne", "la", "meat"], ["flor", "la", "flower"],
  ["luz", "la", "light"], ["sal", "la", "salt"], ["coche", "el", "car"], ["café", "el", "coffee"],
  ["parque", "el", "park"], ["hombre", "el", "man"], ["nombre", "el", "name"], ["pie", "el", "foot"],
  ["viaje", "el", "trip"], ["tren", "el", "train"], ["pan", "el", "bread"], ["sol", "el", "sun"],
  ["árbol", "el", "tree"], ["reloj", "el", "watch"], ["lápiz", "el", "pencil"], ["papel", "el", "paper"],
  ["color", "el", "colour"], ["hotel", "el", "hotel"], ["país", "el", "country"], ["mes", "el", "month"],
];

export const NOUNS: Noun[] = RAW.map(([word, article, en]) => ({ word, article, en }));

/** Single el/la nouns from the learner's phrases ("la mochila"), added to the built-in list. */
export function nounsFromPool(pool: GameItem[]): Noun[] {
  const out: Noun[] = [];
  for (const item of pool) {
    const m = item.es.trim().match(/^(el|la) ([a-záéíóúñü]+)$/i);
    if (!m) continue;
    out.push({ article: m[1].toLowerCase() as Article, word: m[2].toLowerCase(), en: item.en.replace(/^the /i, "") });
  }
  return out;
}

/** Built-in nouns plus the learner's, without duplicates. */
export function genderDeck(pool: GameItem[]): Noun[] {
  const seen = new Set(NOUNS.map((n) => n.word));
  return [...NOUNS, ...nounsFromPool(pool).filter((n) => !seen.has(n.word) && seen.add(n.word))];
}

const GREEK_MA = new Set(["problema", "idioma", "tema", "sistema", "programa", "clima", "drama", "poema"]);
const SHORTENED = new Set(["foto", "moto", "radio"]);

/** One-line tip for a noun: which rule it follows, or why it's an exception. */
export function genderTip(n: Noun): string {
  const w = n.word;
  if (w === "agua") return "Agua is feminine, but it takes el because it starts with a stressed a: el agua fría.";
  if (w === "día" || w === "mapa" || w === "planeta" || w === "sofá") return `Exception: ${w} ends in -a but is masculine. El ${w}.`;
  if (GREEK_MA.has(w)) return "Most words ending in -ma come from Greek and are masculine: el problema, el tema.";
  if (w === "mano") return "Exception: la mano ends in -o but is feminine.";
  if (SHORTENED.has(w)) return `La ${w} is short for a feminine word (la ${w === "foto" ? "fotografía" : w === "moto" ? "motocicleta" : "radiodifusión"}).`;
  if (/(ción|sión)$/.test(w)) return "Words ending in -ción / -sión are feminine.";
  if (/(dad|tad|tud)$/.test(w)) return "Words ending in -dad, -tad and -tud are feminine.";
  if (/umbre$/.test(w)) return "Words ending in -umbre are feminine.";
  if (/o$/.test(w) && n.article === "el") return "Most nouns ending in -o are masculine.";
  if (/a$/.test(w) && n.article === "la") return "Most nouns ending in -a are feminine.";
  return `No rule for this ending: learn it with its article. ${n.article === "el" ? "El" : "La"} ${w}.`;
}
