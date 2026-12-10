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

let noiseBuffer: AudioBuffer | null = null;

/** Filtered white noise sweeping from one pitch to another: the base of roars, flames, whooshes and wing beats. */
function noise(start: number, duration: number, filter: BiquadFilterType, fromHz: number, toHz: number, volume: number) {
  const ac = audio();
  if (!ac) return;
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + start;
  const source = ac.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const band = ac.createBiquadFilter();
  band.type = filter;
  band.frequency.setValueAtTime(fromHz, t);
  band.frequency.exponentialRampToValueAtTime(toHz, t + duration);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.08, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(band).connect(gain).connect(ac.destination);
  source.start(t);
  source.stop(t + duration + 0.05);
}

/**
 * Sounds for the 3D creatures' shows, named after the effect they go with (see SHOW_FX in heroShowcase.ts).
 * Quiet on purpose: they sit under the music of the app's own feedback sounds.
 */
export const creatureSfx: Partial<Record<string, () => void>> = {
  fire() {
    noise(0, 1.1, "bandpass", 900, 300, 0.22); // the roar of the flame
    noise(0.05, 0.9, "highpass", 3000, 5000, 0.05); // its crackle
  },
  fireball() {
    noise(0, 0.6, "lowpass", 1800, 120, 0.3);
    tone(90, 0, 0.5, "sawtooth", 0.06);
  },
  flameColumn() {
    noise(0, 1.4, "bandpass", 500, 1200, 0.12);
  },
  shockwave() {
    tone(70, 0, 0.45, "sine", 0.25); // a deep boom
    noise(0, 0.3, "lowpass", 600, 80, 0.15);
  },
  dust() {
    noise(0, 0.25, "lowpass", 500, 150, 0.12); // a soft thump
  },
  sparkles() {
    [1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.06, 0.25, "sine", 0.05));
  },
  magic() {
    [880, 1109, 1319, 1760].forEach((f, i) => tone(f, i * 0.08, 0.3, "triangle", 0.05));
  },
  smoke() {
    noise(0, 0.5, "lowpass", 900, 200, 0.1); // a puff
  },
  feathers() {
    noise(0, 0.35, "bandpass", 400, 900, 0.12); // a wing beat
  },
  foxfire() {
    [660, 990, 1320].forEach((f, i) => tone(f, i * 0.12, 0.5, "sine", 0.05));
  },
  ash() {
    noise(0, 0.9, "highpass", 2000, 800, 0.06);
  },
  /** A roar for screeches and roars, played by shows on their shockwave from the mouth. */
  roar() {
    noise(0, 0.9, "bandpass", 300, 160, 0.3);
    tone(110, 0, 0.8, "sawtooth", 0.07);
    tone(82, 0.05, 0.75, "sawtooth", 0.05);
  },
};
