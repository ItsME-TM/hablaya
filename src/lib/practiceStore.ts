"use client";
import type { PracticeData } from "./practice";

/** The device's copy of the practice bundle, so Review and Games open with no signal. */
const KEY = "hablaya-practice";
/** On a slow connection, use the copy after this long. */
const TIMEOUT_MS = 6000;
/** Games start from a copy this fresh straight away and update it in the background. */
const FRESH_MS = 12 * 3600_000;

type Saved = { at: number; data: PracticeData };

function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null;
    return saved && Array.isArray(saved.data?.words) && Array.isArray(saved.data.slugs) ? saved : null;
  } catch {
    return null;
  }
}

/** Gets the newest bundle and keeps a copy. Null when there's no connection. */
async function fetchPractice(): Promise<PracticeData | null> {
  try {
    const res = await fetch("/api/practice", { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as PracticeData;
    try {
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data } satisfies Saved));
    } catch {} // storage full or blocked: only offline use is lost
    return data;
  } catch {
    return null;
  }
}

/** The newest data, or the device's copy when offline. Null when there's neither. */
export async function loadPractice(): Promise<PracticeData | null> {
  return (await fetchPractice()) ?? readSaved()?.data ?? null;
}

/** For games: a recent copy at once (refreshed in the background for next time), otherwise like loadPractice. */
export async function loadPracticeQuick(): Promise<PracticeData | null> {
  const saved = readSaved();
  if (saved && Date.now() - saved.at < FRESH_MS) {
    void fetchPractice();
    return saved.data;
  }
  return loadPractice();
}

/** Signing out: forget this learner's words and the pages kept for offline use. */
export function clearDeviceCopies() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  navigator.serviceWorker?.controller?.postMessage({ type: "clear-pages" });
}
