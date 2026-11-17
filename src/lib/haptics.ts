/**
 * Haptic feedback: one named pattern per moment, so right / wrong / heart lost / lesson done / combo …
 * each feel different (like Duolingo).
 *
 * - Android (and other browsers with the Vibration API): the pattern as written, in ms (on, off, on, …).
 * - iPhone / iPad (iOS 18+ Safari, also from the Home Screen): there is no Vibration API, but toggling a
 *   hidden `<input type="checkbox" switch>` gives one system "tick". Patterns are played as ticks at the
 *   start of each "on" part (long parts get a second tick so they feel heavier). Older iOS does nothing.
 * - Can be turned off in Settings (saved on this device only).
 */

export type HapticName =
  | "tap"
  | "select"
  | "correct"
  | "almost"
  | "wrong"
  | "heart"
  | "noHearts"
  | "complete"
  | "streak"
  | "crown"
  | "badge"
  | "goal"
  | "levelUp"
  | "combo"
  | "best"
  | "tick"
  | "timeUp"
  | "micOn"
  | "micOff"
  | "message"
  | "nudge"
  | "error";

/** Vibration patterns in ms: on, off, on, off, … */
export const HAPTICS: Record<HapticName, number[]> = {
  tap: [8], // any button / link / tab
  select: [14], // pick a tile, option or card
  correct: [18, 70, 32], // light "da-DING": two taps, the second stronger
  almost: [30, 60, 14], // close but not quite: strong then fading
  wrong: [60, 60, 60], // heavy double thud
  heart: [130], // one long thud: a heart is gone
  noHearts: [150, 80, 150, 80, 320], // out of hearts
  complete: [20, 40, 20, 40, 20, 40, 90], // drum roll: lesson / game / story finished
  streak: [40, 60, 40, 60, 40, 60, 200], // streak went up
  crown: [30, 30, 30, 30, 30, 30, 30, 120, 260], // new crown level
  badge: [15, 40, 15, 40, 15, 40, 15, 40, 150], // new badge
  goal: [25, 35, 25, 35, 140], // daily goal reached
  levelUp: [20, 30, 40, 30, 60, 30, 180], // new level: growing pulses
  combo: [12, 30, 12, 30, 45], // every 3 right in a row in games
  best: [60, 40, 60, 40, 60, 40, 260], // new best score
  tick: [6], // last seconds of a timed game
  timeUp: [220], // the clock ran out
  micOn: [10, 40, 26], // starts listening: rising
  micOff: [26, 40, 10], // stops listening: falling
  message: [10, 60, 10], // Profe Lola replied
  nudge: [10, 90, 30], // Lola corrected something
  error: [40, 40, 40, 40, 40], // something failed
};

const PREF_KEY = "hablaya-haptics";
/** iOS ticks closer than this blur into one. */
const TICK_GAP_MS = 45;
const LONG_PART_MS = 100;
const MAX_TICKS = 8;

/** Start times (ms) of the iOS ticks that stand in for a vibration pattern. */
export function iosTicks(pattern: number[]): number[] {
  const ticks: number[] = [];
  let t = 0;
  pattern.forEach((ms, i) => {
    if (i % 2 === 0 && ms > 0) {
      if (!ticks.length || t - ticks[ticks.length - 1] >= TICK_GAP_MS) ticks.push(t);
      if (ms >= LONG_PART_MS) ticks.push(t + Math.min(ms - TICK_GAP_MS, 80));
    }
    t += ms;
  });
  return ticks.slice(0, MAX_TICKS);
}

export function hapticsEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on: boolean) {
  try {
    if (on) localStorage.removeItem(PREF_KEY);
    else localStorage.setItem(PREF_KEY, "off");
  } catch {}
}

type Engine = "vibrate" | "ios" | "none";
let engine: Engine | null = null;

function detect(): Engine {
  if (typeof window === "undefined") return "none";
  if (typeof navigator.vibrate === "function") return "vibrate";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

/** Does this device give any haptic feedback? (For the Settings switch.) */
export function hapticsSupported(): boolean {
  return (engine ??= detect()) !== "none";
}

/** One iOS system tick: clicking the label of a hidden switch makes iOS 18+ play its toggle haptic. */
function iosTick() {
  const label = document.createElement("label");
  label.ariaHidden = "true";
  label.style.display = "none";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  label.remove();
}

let iosTimers: ReturnType<typeof setTimeout>[] = [];
let pendingTap: ReturnType<typeof setTimeout> | undefined;

/** Plays a named pattern (stops whatever was playing). */
export function haptic(name: HapticName) {
  if (name !== "tap") clearTimeout(pendingTap); // a bigger moment replaces the plain tap of the same press
  if (!hapticsEnabled()) return;
  engine ??= detect();
  const pattern = HAPTICS[name];
  try {
    if (engine === "vibrate") navigator.vibrate(pattern);
    else if (engine === "ios") {
      iosTimers.forEach(clearTimeout);
      iosTimers = [];
      for (const at of iosTicks(pattern)) {
        if (at === 0) iosTick();
        else iosTimers.push(setTimeout(iosTick, at));
      }
    }
  } catch {}
}

/**
 * The light tap for a press, played just after the click handlers run, so a press that triggers its
 * own pattern (e.g. Check → correct) only plays that one.
 */
export function hapticTap() {
  clearTimeout(pendingTap);
  pendingTap = setTimeout(() => haptic("tap"), 0);
}
