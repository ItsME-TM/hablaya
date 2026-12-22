/**
 * Tap a word in a story or the news: what it means and what to save for Review. Everything here works offline and
 * without AI: the glossary, the lesson words, the Verb Gym's verbs (every form it can build) and its nouns.
 * Words it doesn't know go to /api/word. Loaded on the first tap (see TapText), so pages stay light.
 */
import { GLOSSARY } from "../data/glossary.ts";
import { LESSONS } from "../data/lessons.ts";
import { NOUNS } from "./gender.ts";
import { splitWords } from "./splitWords.ts";
import { PERSONS, TENSES, VERBS, conjugate } from "./verbs.ts";

/** `save` is the form that goes into Review: the infinitive of a verb, the singular of a noun. */
export type WordMeaning = { meaning: string; save: { term: string; translation: string } };

/** In PERSONS, él / ella is also the form for usted. */
const FORMAL_PERSON = 2;

/** Longest word accepted (also checked by /api/word). */
export const MAX_WORD_LENGTH = 40;

const wordKey = (word: string) => word.normalize("NFC").toLocaleLowerCase("es");

let forms: Map<string, WordMeaning> | null = null;

/** Every other word the app already teaches. Lesson words win over nouns, nouns over verb forms. */
function knownForms(): Map<string, WordMeaning> {
  if (forms) return forms;
  const found = new Map<string, WordMeaning>();
  for (const lesson of LESSONS) {
    for (const { es, en } of lesson.items) {
      const words = splitWords(es).filter((piece) => piece.word);
      if (words.length === 1 && !found.has(wordKey(words[0].text))) {
        const term = wordKey(words[0].text);
        found.set(term, { meaning: en, save: { term, translation: en } });
      }
    }
  }
  for (const { word, article, en } of NOUNS) {
    const key = wordKey(word);
    if (!found.has(key)) found.set(key, { meaning: en, save: { term: `${article} ${key}`, translation: `the ${en}` } });
  }
  for (const verb of VERBS) {
    const save = { term: verb.inf, translation: verb.en };
    if (!found.has(verb.inf)) found.set(verb.inf, { meaning: verb.en, save });
    for (const tense of TENSES) {
      PERSONS.forEach((person, i) => {
        const key = wordKey(conjugate(verb, tense.id, i as 0 | 1 | 2 | 3 | 4));
        if (!found.has(key)) found.set(key, { meaning: `${verb.en} (${i === FORMAL_PERSON ? `${person.en} / you, formal` : person.en}, ${tense.label.toLowerCase()})`, save });
      });
    }
  }
  forms = found;
  return found;
}

/** The meaning of a word the app knows, or null. */
export function lookupWord(word: string): WordMeaning | null {
  const key = wordKey(word);
  const entry = GLOSSARY.get(key);
  if (entry) return { meaning: entry.meaning, save: { term: entry.base ?? key, translation: entry.baseMeaning ?? entry.meaning } };
  return knownForms().get(key) ?? null;
}
