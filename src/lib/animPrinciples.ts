/*
 * Disney's animation principles as small pure functions, shared by the 3D heroes (Hero3D) and tested in node.
 * See the guide "Animation Principles for Hablaya" (project files) for the why behind each one.
 *
 * Everything here takes plain numbers and allocates nothing, so it is safe to call every frame.
 */

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Slow in & slow out with zero speed *and* zero acceleration at both ends (Perlin's smootherstep). */
export function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}
/** Fast start, soft landing: for things arriving. */
export function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}
/** Soft start, fast finish: for things leaving or falling. */
export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}
/** Slow in, fast middle, slow out. */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Squash and stretch keeps the volume: when something gets `sy` times taller it gets 1/√sy times wider (on both
 * horizontal axes), so a squash reads as soft, not as shrinking.
 */
export function volumeWidth(sy: number): number {
  return 1 / Math.sqrt(Math.max(0.05, sy));
}

/** A key in a little timeline: at `t` (0..1) the value is `v`, reached with `ease` from the previous key. */
type Key = readonly [t: number, v: number, ease?: (t: number) => number];

/** Value of a keyed timeline at `t` (0..1). Each segment eases with its end key's curve (smootherstep by default). */
function keyed(keys: readonly Key[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease = smootherstep] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}

/*
 * The five parts of a jump: anticipation (crouch), take-off (stretch), hang time at the top, the fall, and a squash on
 * landing that overshoots and settles (follow through).
 */
const HOP_HEIGHT: readonly Key[] = [
  [0, 0],
  [0.2, 0],
  [0.52, 1, easeOutCubic], // springs up, slowing toward the top (hang time)
  [0.8, 0, easeInCubic], // speeds up on the way down (gravity)
  [1, 0],
];
const HOP_STRETCH: readonly Key[] = [
  [0, 1],
  [0.2, 0.84], // crouch: squash down before the jump
  [0.32, 1.14, easeOutCubic], // take-off: tall and thin
  [0.52, 1], // round again at the top
  [0.74, 1.07], // stretched by the fall
  [0.84, 0.82, easeOutCubic], // lands: squash wide
  [0.93, 1.04], // overshoots back up
  [1, 1], // settles
];

/** A happy hop at `t` (0..1): `y` is the height as a share of the hop (0..1), `sy` the vertical stretch. */
export function hopPose(t: number): { y: number; sy: number } {
  const x = clamp01(t);
  return { y: keyed(HOP_HEIGHT, x), sy: keyed(HOP_STRETCH, x) };
}

/* A sigh: a little breath in (anticipation), a slow sink and bow, then a slow recovery. */
const SIGH_STRETCH: readonly Key[] = [
  [0, 1],
  [0.15, 1.03],
  [0.5, 0.92],
  [1, 1],
];
const SIGH_TILT: readonly Key[] = [
  [0, 0],
  [0.15, -0.15],
  [0.5, 1],
  [1, 0],
];

/** A sad sigh at `t` (0..1): `sy` the vertical stretch, `tilt` how far it bows (0..1, negative = lifts first). */
export function sighPose(t: number): { sy: number; tilt: number } {
  const x = clamp01(t);
  return { sy: keyed(SIGH_STRETCH, x), tilt: keyed(SIGH_TILT, x) };
}

/**
 * Uneven breathing, 0 (out) .. 1 (in): the inhale takes 40% of the breath and the exhale 60%, so it never ticks like
 * a metronome. `time` in seconds, `rate` in breaths per second.
 */
export function breath(time: number, rate: number): number {
  const phase = time * rate - Math.floor(time * rate);
  return phase < 0.4 ? easeInOutCubic(phase / 0.4) : 1 - easeInOutCubic((phase - 0.4) / 0.6);
}

/**
 * A wave that doesn't repeat in an obvious way: two sines at an uneven ratio, -1..1. Used for idle sway so a
 * model never rocks like a metronome.
 */
export function organicWave(time: number): number {
  return Math.sin(time) * 0.72 + Math.sin(time * 2.31 + 1.3) * 0.28;
}

/** Firelight flicker, 0.7..1: a few waves mixed (a flame wavers; random per-frame noise looks like a bad bulb). */
export function flicker(time: number): number {
  const w = Math.sin(time * 17) * 0.5 + Math.sin(time * 29 + 1.7) * 0.3 + Math.sin(time * 7.3 + 0.4) * 0.2;
  return 0.85 + w * 0.15;
}

/** A glow that breathes, 0..1: rises a little quicker than it falls. */
export function glowPulse(time: number, rate: number): number {
  return breath(time, rate);
}

/**
 * One step of an under-damped spring that chases `target`: follow through with weight (it lags, overshoots a
 * little, then settles). Mutates and returns `state`. `frequency` in Hz, `damping` 0..1 (1 = no overshoot).
 */
export function springStep(state: { x: number; v: number }, target: number, delta: number, frequency = 3, damping = 0.55) {
  const w = 2 * Math.PI * frequency;
  // Semi-implicit Euler in small steps stays stable even on a slow frame.
  const steps = Math.max(1, Math.ceil(delta / (1 / 120)));
  const dt = delta / steps;
  for (let i = 0; i < steps; i++) {
    state.v += (-2 * damping * w * state.v - w * w * (state.x - target)) * dt;
    state.x += state.v * dt;
  }
  return state;
}
