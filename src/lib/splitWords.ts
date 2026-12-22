export type TextPiece = { text: string; start: number; word: boolean };

/** Splits a sentence into words and what stands between them; joined together they are the sentence again. */
export function splitWords(text: string): TextPiece[] {
  return [...text.matchAll(/\p{L}[\p{L}\p{M}]*|[^\p{L}]+/gu)].map((match) => ({
    text: match[0],
    start: match.index,
    word: /^\p{L}/u.test(match[0]),
  }));
}
