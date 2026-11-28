"use client";
import { useEffect } from "react";
import { hapticTap, iosTapOverlay } from "@/lib/haptics";
import { unlockAudio } from "@/lib/sfx";

const PRESSABLE = 'button, a[href], [role="button"], [role="tab"], summary, select';
/** Where iPhone tick overlays go (not select / summary: the label would take over their own tap). */
const OVERLAY_ON = 'button, a[href], [role="button"], [role="tab"]';
const SWITCH_ID = "hablaya-haptic-switch";

/**
 * A light haptic tap for every button, link and tab press in the app (one listener for the whole page).
 * Opt out with `data-haptic="off"`. Presses that play their own pattern (right / wrong …) replace it.
 *
 * iPhone: since iOS 26.5 only a real finger tap on a switch ticks, so each pressable gets an invisible
 * `<label for=…>` child covering it, wired to one hidden switch. The tap lands on the label (so iOS
 * ticks) and still bubbles to the button, so its onClick runs as usual.
 * Also unlocks sound on the first tap (Safari only starts audio inside a tap).
 */
export function HapticTaps() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(PRESSABLE);
      if (!el || el.closest('[data-haptic="off"]')) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      hapticTap();
    };
    const onFirstPress = () => unlockAudio();
    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerdown", onFirstPress, true);
    const stopOverlays = iosTapOverlay() ? startOverlays() : () => {};
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerdown", onFirstPress, true);
      stopOverlays();
    };
  }, []);
  return null;
}

/** Hidden switch + label overlays, kept in place as React adds and re-renders buttons. */
function startOverlays(): () => void {
  let input = document.getElementById(SWITCH_ID) as HTMLInputElement | null;
  if (!input) {
    input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.id = SWITCH_ID;
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    // The forwarded click shouldn't look like a press to anything else on the page.
    input.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(input);
  }

  const wants = (el: Element) =>
    !el.closest('[data-haptic="off"]') &&
    !(el instanceof HTMLButtonElement && el.type === "submit" && el.form) && // a label would take the form's submit
    !el.closest("label");

  const ensure = (el: Element) => {
    if (!wants(el)) return;
    for (const c of el.children) if (c.classList.contains("haptic-hit")) return;
    // No class is added to the host: React owns className and would drop it, letting the label escape and
    // cover other buttons (it covered the whole tab bar). globals.css positions any element holding a label.
    const label = document.createElement("label");
    label.htmlFor = SWITCH_ID;
    label.className = "haptic-hit";
    label.setAttribute("aria-hidden", "true");
    el.appendChild(label);
  };

  const scan = (root: Element) => {
    if (root.matches(OVERLAY_ON)) ensure(root);
    root.querySelectorAll(OVERLAY_ON).forEach(ensure);
  };

  let observer: MutationObserver | null = null;
  // Start once the page has loaded and React has taken over the server HTML (an extra child before
  // hydration would be a mismatch).
  const begin = () => {
    scan(document.body);
    observer = new MutationObserver((records) => {
      for (const r of records) {
        // React replacing a button's text can drop the label: put it back.
        const host = r.target instanceof Element ? r.target.closest(OVERLAY_ON) : null;
        if (host) ensure(host);
        r.addedNodes.forEach((n) => n instanceof Element && !n.classList.contains("haptic-hit") && scan(n));
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const onLoad = () => (timer = setTimeout(begin, 300));
  if (document.readyState === "complete") onLoad();
  else window.addEventListener("load", onLoad, { once: true });

  return () => {
    clearTimeout(timer);
    window.removeEventListener("load", onLoad);
    observer?.disconnect();
  };
}
