"use client";

/**
 * Small feedback sounds made with the Web Audio API (no audio files to download),
 * plus a short vibration where the device supports it (Android; iOS Safari ignores it).
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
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

function buzz(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

export const sfx = {
  correct() {
    tone(660, 0, 0.12);
    tone(990, 0.09, 0.18);
    buzz(30);
  },
  wrong() {
    tone(220, 0, 0.18, "triangle", 0.2);
    tone(180, 0.12, 0.22, "triangle", 0.2);
    buzz([40, 60, 40]);
  },
  complete() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22));
    buzz([30, 50, 30, 50, 60]);
  },
  tap() {
    tone(880, 0, 0.04, "sine", 0.08);
  },
};
