"use client";
import { useEffect } from "react";

const FOCUS_CLASS = "drilling";
/** Screens currently asking for focus mode (a page change can briefly overlap two of them). */
let activeScreens = 0;

/**
 * Focus mode for lessons, stories and games: the tab bar slides away while `active`.
 * Ref-counted, so one screen ending can't bring the bar back while another still wants it hidden.
 * When the last one lets go, fixed bars get a relayout nudge so their tap areas are right again on iPhone.
 */
export function useFocusMode(active: boolean) {
  useEffect(() => {
    if (!active) return;
    activeScreens += 1;
    document.body.classList.add(FOCUS_CLASS);
    return () => {
      activeScreens = Math.max(0, activeScreens - 1);
      if (activeScreens > 0) return;
      document.body.classList.remove(FOCUS_CLASS);
      requestAnimationFrame(nudgeFixedBars);
    };
  }, [active]);
}

/**
 * iPhone can keep stale tap areas on fixed bars (the tab bar) after the keyboard closes or after the bar
 * comes back, until the page lays itself out again. A 1 px scroll there and back forces that relayout.
 */
export function nudgeFixedBars() {
  const x = window.scrollX;
  const y = window.scrollY;
  // At the very bottom a +1 px scroll is clamped to nothing, so go up instead.
  window.scrollTo(x, y > 0 ? y - 1 : y + 1);
  window.scrollTo(x, y);
}
