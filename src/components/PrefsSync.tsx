"use client";
import { useEffect } from "react";
import { savePrefs } from "@/lib/speech";
import { saveSnapshot } from "@/lib/snapshot";
import type { StreakSnapshot } from "@/lib/progress";

/** Keeps this device's voice settings in step with the profile (set on another device or in Settings). */
export function PrefsSync({ lang, rate }: { lang: string; rate: number }) {
  useEffect(() => {
    savePrefs({ lang, rate });
  }, [lang, rate]);
  return null;
}

/** Saves Home's streak on the device so finish screens can show the new streak instantly. */
export function SnapshotSync({ today, streak, todayActive }: StreakSnapshot) {
  useEffect(() => {
    saveSnapshot({ today, streak, todayActive });
  }, [today, streak, todayActive]);
  return null;
}
