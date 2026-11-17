"use client";
import { useEffect } from "react";
import { savePrefs } from "@/lib/speech";
import { saveSnapshot } from "@/lib/snapshot";
import { localDay, streakFrom } from "@/lib/progress";

/** Keeps this device's voice settings in step with the profile (set on another device or in Settings). */
export function PrefsSync({ lang, rate }: { lang: string; rate: number }) {
  useEffect(() => {
    savePrefs({ lang, rate });
  }, [lang, rate]);
  return null;
}

/**
 * Saves Home's streak, XP and goal on the device so finish screens can show the new streak instantly and
 * celebrations know what's new. Uses the browser's own day (the server may be on a different date).
 */
export function SnapshotSync({ days, xp, goal }: { days: { day: string; xp: number }[]; xp?: number; goal?: number }) {
  useEffect(() => {
    const today = localDay();
    const todayXp = days.find((d) => d.day === today)?.xp ?? 0;
    saveSnapshot({ today, streak: streakFrom(days.map((d) => d.day), today), todayActive: todayXp > 0, xp, todayXp, goal });
  }, [days, xp, goal]);
  return null;
}
