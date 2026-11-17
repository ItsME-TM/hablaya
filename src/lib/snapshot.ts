"use client";
import { mergeSnapshot, type StreakSnapshot } from "@/lib/progress";

/** Per-device copy of what Home last showed, used for instant predictions. Safe if storage is unavailable. */
const KEY = "hablaya-snapshot";

/** Saves forward only: an older (cached) page can't move the snapshot back. */
export function saveSnapshot(s: StreakSnapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(mergeSnapshot(loadSnapshot(), s)));
  } catch {}
}

export function loadSnapshot(): StreakSnapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s && typeof s.today === "string" && typeof s.streak === "number" ? s : null;
  } catch {
    return null;
  }
}
