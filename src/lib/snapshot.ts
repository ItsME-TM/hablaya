"use client";
import type { StreakSnapshot } from "@/lib/progress";

/** Per-device copy of what Home last showed, used for instant predictions. Safe if storage is unavailable. */
const KEY = "hablaya-snapshot";

export function saveSnapshot(s: StreakSnapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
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
