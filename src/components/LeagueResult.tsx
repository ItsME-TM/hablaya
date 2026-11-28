"use client";
import { useEffect } from "react";
import { celebrateNow } from "@/lib/celebrate";

const SEEN_KEY = "hablaya-league-result-seen";
/** Let Home settle before the full-screen result appears. */
const SHOW_DELAY_MS = 700;

/**
 * At the start of a new league week, shows last week's result once (promoted / moved down) as a full-screen
 * celebration. Remembered per device by week, so it doesn't repeat.
 */
export function LeagueResult({ week, tier, moved }: { week: string; tier: number; moved: number }) {
  useEffect(() => {
    if (moved === 0) return;
    try {
      if (localStorage.getItem(SEEN_KEY) === week) return;
      localStorage.setItem(SEEN_KEY, week);
    } catch {
      return; // no storage: better to skip it than to show it on every visit
    }
    celebrateNow([{ kind: "league", tier, moved: moved > 0 ? 1 : -1 }], SHOW_DELAY_MS);
  }, [week, tier, moved]);
  return null;
}
