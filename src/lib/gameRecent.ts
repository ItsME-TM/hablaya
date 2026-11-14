/**
 * Phrases played lately in games on this device, so the next game pushes them back and feels new.
 * localStorage only (a convenience: if it's missing or blocked, games still work, just less varied).
 */

const KEY = "hablaya-game-recent";
const KEEP = 40;

export function loadRecent(): Set<string> {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

/** Adds phrases to the end of the list, keeping the last KEEP. */
export function rememberPlayed(phrases: string[]) {
  try {
    const list = [...loadRecent()].filter((p) => !phrases.includes(p));
    localStorage.setItem(KEY, JSON.stringify([...list, ...phrases].slice(-KEEP)));
  } catch {}
}
