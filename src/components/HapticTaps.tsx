"use client";
import { useEffect } from "react";
import { hapticTap } from "@/lib/haptics";

const PRESSABLE = 'button, a[href], [role="button"], [role="tab"], summary, select';

/**
 * A light haptic tap for every button, link and tab press in the app (one listener for the whole page).
 * Opt out with `data-haptic="off"`. Presses that play their own pattern (right / wrong …) replace it.
 */
export function HapticTaps() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(PRESSABLE);
      if (!el || el.closest('[data-haptic="off"]')) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      hapticTap();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
