/** Lowercase, strip accents and punctuation so "¿Cómo estás?" matches "como estas". */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!.,;:"'()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Edit distance between two strings (shared by scoring and memory hooks). */
export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** 0–100 similarity between what was said and the target phrase. */
export function scoreAttempt(target: string, said: string): number {
  const t = normalize(target);
  const s = normalize(said);
  if (!t || !s) return 0;
  const dist = levenshtein(t, s);
  return Math.max(0, Math.round((1 - dist / Math.max(t.length, s.length)) * 100));
}

export const PASS_SCORE = 75;

/** Per-word feedback: which words of the target phrase were heard (allows one-letter slips in longer words). */
export function wordHints(target: string, said: string): { word: string; ok: boolean }[] {
  const heard = normalize(said).split(" ").filter(Boolean);
  return target
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const w = normalize(word);
      if (!w) return { word, ok: true };
      const slack = w.length > 4 ? 1 : 0;
      return { word, ok: heard.some((h) => levenshtein(w, h) <= slack) };
    });
}
