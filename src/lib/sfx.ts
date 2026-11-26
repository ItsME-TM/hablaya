"use client";

/**
 * Small feedback sounds made with the Web Audio API (no audio files to download),
 * plus a matching haptic pattern (see haptics.ts).
 */
import { haptic, type HapticName } from "./haptics";

let ctx: AudioContext | null = null;

/** How many semitones the "correct" chime can climb during a combo. */
const MAX_COMBO_STEPS = 7;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  // Safari also has "interrupted" (e.g. after the mic was used): resume from anything but running.
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  return ctx;
}

/**
 * Starts (or wakes) the audio engine inside a real tap. Safari only allows audio to start in a tap, so
 * without this, sounds that play later (after the mic hears you, when a timer ends) can stay silent.
 */
export function unlockAudio() {
  const ac = audio();
  if (!ac || ac.state === "running") return;
  try {
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 1, 22050);
    src.connect(ac.destination);
    src.start(0);
  } catch {}
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", volume = 0.18) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const sfx = {
  /** `combo` = right answers in a row: each one rings a little higher (capped), like a rising streak. */
  correct(combo = 1) {
    const steps = Math.min(Math.max(combo - 1, 0), MAX_COMBO_STEPS);
    const lift = 2 ** (steps / 12); // one semitone higher per answer in a row
    tone(660 * lift, 0, 0.12);
    tone(990 * lift, 0.09, 0.18);
    haptic("correct");
  },
  /** `feel` lets "almost right" feel softer than a plain miss. */
  wrong(feel: HapticName = "wrong") {
    tone(220, 0, 0.18, "triangle", 0.2);
    tone(180, 0.12, 0.22, "triangle", 0.2);
    haptic(feel);
  },
  complete() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22));
    haptic("complete");
  },
  /** Rising whoosh + chord for the streak flame. */
  streak() {
    [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.07, 0.3, "triangle", 0.14));
    tone(1175, 0.3, 0.45, "sine", 0.12);
  },
  /** Bright fanfare for goal / level / badge. */
  fanfare() {
    [523, 659, 784].forEach((f) => tone(f, 0, 0.18, "square", 0.05));
    [659, 784, 1047].forEach((f) => tone(f, 0.18, 0.5, "triangle", 0.12));
  },
  tap() {
    tone(880, 0, 0.04, "sine", 0.08);
    haptic("select");
  },
};
