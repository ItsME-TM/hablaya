"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** A tab tap that hasn't changed the page after this long is stuck: load the page fully instead. */
const STUCK_NAV_MS = 5000;
/** Back from the background after this long: fetch fresh data (streak, hearts, due words). */
const STALE_AFTER_MS = 15 * 60_000;

/**
 * Keeps the app responsive on phones:
 * - Tab bar watchdog: if a tab tap doesn't change the page within 5 s (a request hung while the phone
 *   slept, or the client router got stuck), do a normal full page load of that tab.
 * - iPhone: after the keyboard closes, nudge the scroll so fixed bars (tab bar) get their tap areas back.
 * - Coming back after 15+ minutes in the background refreshes the page's data.
 */
export function AppHealth() {
  const router = useRouter();

  // Tab bar watchdog: when the timer fires it checks the real URL, so a page change that worked cancels it.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("[data-nav] a[href]") as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || to.pathname === location.pathname) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (location.pathname !== to.pathname) location.assign(to.pathname + to.search);
      }, STUCK_NAV_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // iPhone: closing the keyboard can leave fixed bars with shifted tap areas until the page relayouts.
  useEffect(() => {
    if (!/iPad|iPhone|iPod/.test(navigator.userAgent) && !(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return;
    const onFocusOut = (e: FocusEvent) => {
      const el = e.target as Element | null;
      if (!el?.matches?.("input, textarea, select, [contenteditable]")) return;
      setTimeout(() => {
        if (document.activeElement?.matches("input, textarea, select, [contenteditable]")) return; // moved to another field
        const y = window.scrollY;
        window.scrollTo(window.scrollX, y + 1);
        window.scrollTo(window.scrollX, y);
      }, 80);
    };
    document.addEventListener("focusout", onFocusOut);
    return () => document.removeEventListener("focusout", onFocusOut);
  }, []);

  // Back after a long time in the background: the cached page data is old.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router]);

  return null;
}
