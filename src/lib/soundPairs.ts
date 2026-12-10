/**
 * "Sound Pairs": minimal pairs that English speakers mix up. Lola says one word of a set and the
 * learner picks which one they heard. Pure data and helpers, loadable by the Node tests.
 */

export type SoundKind = "r" | "ñ" | "vowel" | "stress";
export type SoundWord = { es: string; en: string };
export type SoundSet = { kind: SoundKind; words: SoundWord[] };

export const SOUND_KINDS: Record<SoundKind, { label: string; tip: string }> = {
  r: { label: "r or rr?", tip: "rr (and r at the start of a word) is a rolled trill. A single r in the middle is one quick tap, like the tt in 'butter'." },
  ñ: { label: "n or ñ?", tip: "ñ sounds like the ny in 'canyon'. n is a plain n." },
  vowel: { label: "Which vowel?", tip: "Spanish vowels are short and pure: a as in 'father', e as in 'bed', i as in 'machine', o as in 'more', u as in 'rule'." },
  stress: { label: "Where's the stress?", tip: "A written accent moves the stress, and often the meaning: papa (potato) vs papá (dad), hablo (I speak) vs habló (he spoke)." },
};

const S = (kind: SoundKind, ...pairs: [string, string][]): SoundSet => ({ kind, words: pairs.map(([es, en]) => ({ es, en })) });

export const SOUND_SETS: SoundSet[] = [
  S("r", ["pero", "but"], ["perro", "dog"]),
  S("r", ["caro", "expensive"], ["carro", "car"]),
  S("r", ["cero", "zero"], ["cerro", "hill"]),
  S("r", ["coro", "choir"], ["corro", "I run"]),
  S("r", ["ahora", "now"], ["ahorra", "he saves"]),
  S("r", ["para", "for"], ["parra", "grapevine"]),
  S("ñ", ["cana", "grey hair"], ["caña", "cane"]),
  S("ñ", ["pena", "sorrow"], ["peña", "rock"]),
  S("ñ", ["mono", "monkey"], ["moño", "hair bun"]),
  S("ñ", ["una", "one"], ["uña", "fingernail"]),
  S("ñ", ["sueno", "I sound"], ["sueño", "dream"]),
  S("vowel", ["paso", "step"], ["peso", "weight"], ["piso", "floor"], ["puso", "he put"]),
  S("vowel", ["casa", "house"], ["cosa", "thing"]),
  S("vowel", ["mesa", "table"], ["misa", "mass"]),
  S("vowel", ["pelo", "hair"], ["palo", "stick"]),
  S("vowel", ["dedo", "finger"], ["dado", "dice"]),
  S("stress", ["papa", "potato"], ["papá", "dad"]),
  S("stress", ["hablo", "I speak"], ["habló", "he spoke"]),
  S("stress", ["esta", "this"], ["está", "is"]),
  S("stress", ["tomo", "I take"], ["tomó", "she took"]),
  S("stress", ["llamo", "I call"], ["llamó", "he called"]),
  S("stress", ["término", "term"], ["termino", "I finish"], ["terminó", "she finished"]),
  S("stress", ["práctico", "practical"], ["practico", "I practise"], ["practicó", "he practised"]),
];

export type SoundRound = { set: SoundSet; answer: SoundWord; options: SoundWord[] };

/** Picks a set (not one of the last few) and the word Lola says. Options keep the set's order. */
export function soundRound(recent: readonly SoundSet[] = [], rand = Math.random): SoundRound {
  const fresh = SOUND_SETS.filter((s) => !recent.includes(s));
  const pool = fresh.length ? fresh : SOUND_SETS;
  const set = pool[Math.floor(rand() * pool.length)];
  const answer = set.words[Math.floor(rand() * set.words.length)];
  return { set, answer, options: set.words };
}
