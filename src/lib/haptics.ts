/**
 * Haptic feedback: one named pattern per moment, so right / wrong / heart lost / lesson done / combo …
 * each feel different (like Duolingo).
 *
 * - Android (and other browsers with the Vibration API): the pattern as written, in ms (on, off, on, …).
 * - iPhone / iPad: there is no Vibration API, but toggling an `<input type="checkbox" switch>` plays the
 *   system "tick" (Safari 17.4+). Since iOS 26.5 only a real finger tap toggling it ticks, so HapticTaps
 *   lays an invisible label for a shared switch over every button: one tick per tap. Below 26.5, toggling
 *   it from code also works, so patterns play as ticks at the start of each "on" part (long parts get a
 *   second tick). Moments that don't come from a tap (a timer, the mic) can't tick on 26.5+.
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

/** iOS / Safari version [major, minor] from the user agent ("Version/26.5", else "OS 18_6"), or null. */
export function parseIosVersion(ua: string): [number, number] | null {
  const m = ua.match(/Version\/(\d+)\.(\d+)/) ?? ua.match(/OS (\d+)_(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** iOS below 26.5 still ticks when the switch is toggled from code (unknown version: try, it's harmless). */
export function iosCodeTicks(ua: string): boolean {
  const v = parseIosVersion(ua);
  return !v || v[0] < 26 || (v[0] === 26 && v[1] < 5);
}

let codeTicks: boolean | null = null;

/** iPhone / iPad with switch support: HapticTaps puts tick overlays on buttons. */
export function iosTapOverlay(): boolean {
  if ((engine ??= detect()) !== "ios" || !hapticsEnabled()) return false;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  return "switch" in input;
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
    else if (engine === "ios" && (codeTicks ??= iosCodeTicks(navigator.userAgent))) {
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
  if ((engine ??= detect()) === "ios") return; // iPhone: the tap overlay ticks on the real tap
  clearTimeout(pendingTap);
  pendingTap = setTimeout(() => haptic("tap"), 0);
}
