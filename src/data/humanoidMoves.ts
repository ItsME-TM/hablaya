/**
 * Moves for the KayKit adventurers and skeletons (knight, mage, rogue, barbarian, ranger and the four skeletons).
 * The free KayKit clip packs only have general clips (idle, interact, throw, jump...), so the knight could not swing
 * a sword nor the ranger draw a bow. These moves drive the shared Rig_Medium bones instead.
 *
 * Plain data (no three.js) so it can be tested in node; src/components/humanoidClips.ts turns a move into a clip.
 * Every move is an offset from the standing idle pose. Conventions (the hero faces the camera along +Z):
 * - Angles are degrees in the hero's own space. Pitch > 0 bends forward (a bow); < 0 leans back.
 *   Turn > 0 turns to its left (our right). Tilt > 0 leans to our left.
 * - Arms, named from the hero's own side: "r" holds the main weapon (gearRight), "l" the shield or bow (gearLeft).
 *   armForward swings the arm up in front (90 = pointing ahead, 170 = straight up), armOut lifts it out sideways,
 *   armAcross swings it in front of the body (< 0 swings it outwards), elbow bends the forearm (never < 0).
 * - crouch bends both knees (degrees at the hip); the hips drop by just enough to keep the feet on the floor.
 * - bodyLift / bodyForward are fractions of the hero's height (bodyLift is never negative: use crouch instead).
 * - breath is the amplitude (degrees of chest pitch) of a slow breathing cycle.
 */
import { smoothValue } from "./creatureMoves.ts";

export const HUMANOID_CHANNELS = [
  "bodyLift",
  "bodyForward",
  "bodyTurn",
  "crouch",
  "spinePitch",
  "spineTurn",
  "spineTilt",
  "chestPitch",
  "chestTurn",
  "headPitch",
  "headTurn",
  "headTilt",
  "rArmForward",
  "rArmOut",
  "rArmAcross",
  "rElbow",
  "lArmForward",
  "lArmOut",
  "lArmAcross",
  "lElbow",
  "breath",
] as const;
export type HumanoidChannel = (typeof HUMANOID_CHANNELS)[number];
export type HumanoidPose = Partial<Record<HumanoidChannel, number>>;
export type HumanoidKey = [time: number, pose: HumanoidPose];

export type HumanoidMove = {
  /** Clip name (Hero3D and the showcases find clips by name). */
  name: string;
  seconds: number;
  /** Looping moves wrap around smoothly; others start and end at the idle pose. */
  loop?: boolean;
  /** Breaths per second (rounded so a loop stays seamless). */
  breathRate?: number;
  keys: HumanoidKey[];
};

const DEFAULT_BREATH_RATE = 0.4;

export const REST_HUMANOID_POSE: Record<HumanoidChannel, number> = Object.fromEntries(
  HUMANOID_CHANNELS.map((channel) => [channel, 0]),
) as Record<HumanoidChannel, number>;

/** Both arms with the same numbers (they are mirrored by the clip builder). */
function bothArms(forward: number, out: number, across: number, elbow: number): HumanoidPose {
  return {
    rArmForward: forward,
    lArmForward: forward,
    rArmOut: out,
    lArmOut: out,
    rArmAcross: across,
    lArmAcross: across,
    rElbow: elbow,
    lElbow: elbow,
  };
}

// ---------- Everyday moves every adventurer gets ----------

/** Tapping the hero: a jump with both arms thrown up, then a second fist pump. */
const CHEER: HumanoidMove = {
  name: "Cheer",
  seconds: 1.7,
  keys: [
    [0.2, { crouch: 14, ...bothArms(20, 0, 0, 40), headPitch: 6 }],
    [0.45, { crouch: 0, bodyLift: 0.06, ...bothArms(165, 25, 0, 15), chestPitch: -8, headPitch: -12 }],
    [0.7, { bodyLift: 0, crouch: 8 }],
    [0.85, { crouch: 0, ...bothArms(145, 25, 0, 35) }],
    [1.05, { bodyLift: 0.03, ...bothArms(170, 25, 0, 10) }],
    [1.3, { bodyLift: 0 }],
  ],
};

/** A right answer in a lesson: a "yes!" fist pump. */
const HAPPY: HumanoidMove = {
  name: "Happy",
  seconds: 1.5,
  keys: [
    [0.2, { rArmForward: 60, rArmAcross: 20, rElbow: 120, crouch: 8, headTilt: 6 }],
    [0.45, { rArmForward: 150, rArmOut: 10, rArmAcross: 0, rElbow: 30, lElbow: 30, crouch: 0, bodyLift: 0.04, chestPitch: -6, headPitch: -10 }],
    [0.65, { rArmForward: 60, rArmOut: 0, rElbow: 130, bodyLift: 0, crouch: 10, chestPitch: 4, headPitch: 0 }],
    [0.85, { rArmForward: 70, rElbow: 115, crouch: 4, headTilt: 0 }],
  ],
};

/** A wrong answer: a sigh, shoulders slump, a little head shake, then back up. */
const SAD: HumanoidMove = {
  name: "Sad",
  seconds: 1.9,
  keys: [
    [0.25, { chestPitch: -5, headPitch: -5 }],
    [0.7, { spinePitch: 4, chestPitch: 5, headPitch: 7, ...bothArms(8, 0, 6, 10), crouch: 4 }],
    [1.05, { headTurn: -14, headTilt: 8 }],
    [1.3, { headTurn: 12, headTilt: -6 }],
    [1.55, { headTurn: 0, headTilt: 0, spinePitch: 2, chestPitch: 2, headPitch: 4, ...bothArms(0, 0, 0, 0), crouch: 0 }],
  ],
};

/** Dozing on its feet: head drooped, slow breaths, a nod now and then. */
const SLEEP: HumanoidMove = {
  name: "Sleep",
  seconds: 6,
  loop: true,
  breathRate: 0.34,
  keys: [
    [0, { spinePitch: 4, chestPitch: 4, headPitch: 9, headTilt: 12, breath: 3, ...bothArms(4, 0, 4, 12), crouch: 5 }],
    [2.8, { headPitch: 12, headTilt: 14 }],
    [3.3, { headPitch: 2, headTilt: 7 }], // nods awake for a moment...
    [4.4, { headPitch: 10, headTilt: 13 }], // ...and drifts off again
  ],
};

/** Fidget: a big yawn behind one hand. */
const YAWN: HumanoidMove = {
  name: "Yawn",
  seconds: 2.4,
  keys: [
    [0.5, { rArmForward: 140, rArmAcross: 30, rElbow: 150, headPitch: -9, chestPitch: -5 }],
    [1.3, { headPitch: -10, headTilt: 5 }],
    [1.75, { rArmForward: 0, rArmAcross: 0, rElbow: 0, headPitch: 0, chestPitch: 0, headTilt: 0 }],
  ],
};

/** Fidget: both arms up and a lean to each side. */
const STRETCH: HumanoidMove = {
  name: "Stretch",
  seconds: 2.6,
  keys: [
    [0.6, { ...bothArms(170, 0, 0, 10), chestPitch: -10, headPitch: -8 }],
    [1.15, { spineTilt: 12, headTilt: 8 }],
    [1.7, { spineTilt: -12, headTilt: -8 }],
    [2.1, { spineTilt: 0, headTilt: 0, ...bothArms(0, 0, 0, 0), chestPitch: 0, headPitch: 0 }],
  ],
};

/** Fidget: a look round over each shoulder. */
const LOOK_ROUND: HumanoidMove = {
  name: "Shake",
  seconds: 2.4,
  keys: [
    [0.45, { headTurn: 35, chestTurn: 10, headTilt: 4 }],
    [0.95, { headTurn: 32 }],
    [1.4, { headTurn: -35, chestTurn: -10, headTilt: -4 }],
    [1.9, { headTurn: -30 }],
  ],
};

const EVERYDAY_MOVES = [CHEER, HAPPY, SAD, SLEEP, YAWN, STRETCH, LOOK_ROUND];

// ---------- Show moves (one per kind of hero; see heroShowcase.ts) ----------

/** Knight: guard, overhead wind-up, a diagonal slash, a shield bash, then a salute with the sword. */
const SWORD_COMBO: HumanoidMove = {
  name: "SwordCombo",
  seconds: 3.6,
  keys: [
    [0.3, { rArmForward: 45, rElbow: 70, lArmForward: 60, lArmAcross: 35, lElbow: 75, crouch: 10 }],
    [0.75, { rArmForward: 160, rArmOut: 35, rElbow: 35, chestTurn: 25, spineTurn: 10, chestPitch: -8, crouch: 6 }],
    [1.0, { rArmForward: 35, rArmOut: 0, rArmAcross: 55, rElbow: 10, chestTurn: -30, spineTurn: -12, chestPitch: 12, headPitch: -12, crouch: 18 }],
    [1.35, { rArmForward: 25, rArmAcross: 60 }],
    [1.8, { lArmForward: 85, lArmAcross: 10, lElbow: 25, rArmForward: 30, rArmAcross: 20, rElbow: 50, chestTurn: 20, spineTurn: 8, chestPitch: 6, bodyForward: 0.04, crouch: 12 }],
    [2.1, { lArmForward: 80 }],
    [2.6, { rArmForward: 115, rArmAcross: 40, rElbow: 125, lArmForward: 20, lArmAcross: 30, lElbow: 60, chestTurn: 0, spineTurn: 0, chestPitch: -4, headPitch: -6, bodyForward: 0, crouch: 0 }],
    [3.2, { rArmForward: 112 }],
  ],
};

/** Mage: hands gather a spell, rise overhead as it floats up, then thrust it forward. */
const SPELLCAST: HumanoidMove = {
  name: "Spellcast",
  seconds: 3.4,
  keys: [
    [0.5, { ...bothArms(55, 0, 35, 80), headPitch: 14, chestPitch: 6, crouch: 6 }],
    [1.2, { ...bothArms(165, 25, 0, 15), headPitch: -5, chestPitch: -6, bodyLift: 0.035, crouch: 0 }],
    [1.5, { bodyLift: 0.045 }],
    [1.8, { rArmForward: 92, rArmOut: 0, rArmAcross: 5, rElbow: 0, lArmForward: -15, lArmOut: 35, lArmAcross: 0, lElbow: 20, chestPitch: 8, spinePitch: 4, chestTurn: -12, headPitch: 2, bodyLift: 0, crouch: 10, bodyForward: 0.03 }],
    [2.5, { rArmForward: 90 }],
  ],
};

/** Rogue: drops into a crouch, slashes right and left, then lunges with a stab. */
const DAGGER_FLURRY: HumanoidMove = {
  name: "DaggerFlurry",
  seconds: 3.0,
  keys: [
    [0.35, { crouch: 22, ...bothArms(50, 0, 0, 85), chestPitch: 10, headPitch: -6 }],
    [0.55, { rArmForward: 90, rArmAcross: -40, rElbow: 30, chestTurn: 20 }],
    [0.72, { rArmAcross: 55, rElbow: 15, chestTurn: -25 }],
    [0.9, { lArmForward: 90, lArmAcross: -40, lElbow: 30, rArmForward: 50, rArmAcross: 10, rElbow: 80 }],
    [1.07, { lArmAcross: 55, lElbow: 15, chestTurn: 25 }],
    [1.4, { rArmForward: 92, rArmAcross: 5, rElbow: 0, lArmForward: 30, lArmAcross: 0, lElbow: 90, chestTurn: -15, chestPitch: 14, bodyForward: 0.07, crouch: 26 }],
    [1.75, { rArmForward: 90 }],
    [2.3, { rArmForward: 70, rArmAcross: 20, rElbow: 110, lArmForward: 0, lElbow: 0, chestTurn: 0, chestPitch: 0, bodyForward: 0, crouch: 0, headPitch: 0, headTilt: 8 }],
  ],
};

/** Barbarian: axe swung up behind the head, a leap, a ground-shaking slam, then a roar with arms wide. */
const AXE_SLAM: HumanoidMove = {
  name: "AxeSlam",
  seconds: 3.4,
  keys: [
    [0.5, { ...bothArms(175, 0, 15, 30), chestPitch: -12, spinePitch: -4, headPitch: 4, crouch: 16 }],
    [0.9, { crouch: 0, rElbow: 20, lElbow: 20 }],
    [1.45, { ...bothArms(25, 0, 20, 0), chestPitch: 18, spinePitch: 8, headPitch: -24, crouch: 30 }],
    [1.85, { crouch: 28 }],
    [2.4, { ...bothArms(20, 55, 0, 70), chestPitch: -8, spinePitch: -3, headPitch: -6, crouch: 8 }],
    [2.9, { headPitch: -8 }],
  ],
};

/** Ranger: bow arm out, draws the string back to the cheek, holds, looses the arrow, follows through. */
const BOW_SHOT: HumanoidMove = {
  name: "BowShot",
  seconds: 3.2,
  keys: [
    [0.35, { lArmForward: 70, lElbow: 20, rArmForward: 60, rArmAcross: 40, rElbow: 70, chestTurn: 20, spineTurn: 8, headTurn: -15 }],
    [0.8, { lArmForward: 90, lArmAcross: -10, lElbow: 5, rArmForward: 88, rArmAcross: 35, rElbow: 150 }],
    [1.35, { rElbow: 155, chestPitch: -3 }],
    [1.45, { rArmForward: 80, rArmAcross: -10, rArmOut: 30, rElbow: 60, chestPitch: 0 }],
    [1.9, { rArmForward: 78 }],
    [2.5, { lArmForward: 10, lArmAcross: 0, lElbow: 20, rArmForward: 0, rArmAcross: 0, rArmOut: 0, rElbow: 0, chestTurn: 0, spineTurn: 0, headTurn: 0, headPitch: -6 }],
  ],
};

/** Skeleton minion: rattles its bones with flailing arms, then a spooky "boo!" with arms up. */
const RATTLE: HumanoidMove = {
  name: "Rattle",
  seconds: 1.8,
  keys: [
    [0.2, { rArmOut: 50, lArmOut: 50, rElbow: 60, lElbow: 60, headTilt: 15, spineTilt: 6 }],
    [0.4, { rArmOut: 20, lArmOut: 70, headTilt: -15, spineTilt: -6, bodyLift: 0.02 }],
    [0.6, { rArmOut: 70, lArmOut: 20, headTilt: 15, spineTilt: 6, bodyLift: 0 }],
    [0.8, { rArmOut: 30, lArmOut: 60, headTilt: -12, spineTilt: -5, bodyLift: 0.02 }],
    [1.05, { ...bothArms(150, 20, 0, 30), headTilt: 0, spineTilt: 0, bodyLift: 0.04, headPitch: -10 }],
    [1.35, { bodyLift: 0 }],
  ],
};

/** Skeleton knight, once rebuilt: raises its sword high in triumph. */
const SWORD_RAISE: HumanoidMove = {
  name: "SwordRaise",
  seconds: 1.8,
  keys: [
    [0.5, { rArmForward: 170, rArmOut: 10, rElbow: 5, lArmOut: 30, lElbow: 40, chestPitch: -8, headPitch: -12 }],
    [1.3, { rArmForward: 168 }],
  ],
};

const SHOW_MOVES: Record<string, HumanoidMove> = {
  hero_knight: SWORD_COMBO,
  hero_mage: SPELLCAST,
  hero_rogue: DAGGER_FLURRY,
  hero_barbarian: AXE_SLAM,
  hero_ranger: BOW_SHOT,
  hero_skeleton_minion: RATTLE,
  hero_skeleton_knight: SWORD_RAISE,
  hero_skeleton_mage: SPELLCAST,
  hero_skeleton_rogue: DAGGER_FLURRY,
};

/** Each adventurer's moves: its show move first, then the everyday ones. */
export const HUMANOID_MOVES: Record<string, HumanoidMove[]> = Object.fromEntries(
  Object.entries(SHOW_MOVES).map(([heroId, show]) => [heroId, [show, ...EVERYDAY_MOVES]]),
);

export function humanoidMoves(heroId: string): HumanoidMove[] {
  return HUMANOID_MOVES[heroId] ?? [];
}

/** Each channel's value at each key (keys carry forward what they leave out); one-shot moves start and end at rest. */
export function resolveHumanoidKeys(move: HumanoidMove): { time: number; pose: Record<HumanoidChannel, number> }[] {
  const frames: { time: number; pose: Record<HumanoidChannel, number> }[] = [];
  let current = { ...REST_HUMANOID_POSE };
  for (const [time, pose] of move.keys) {
    current = { ...current, ...pose };
    frames.push({ time, pose: current });
  }
  if (move.loop) return frames;
  if (frames.length === 0 || frames[0].time > 0) frames.unshift({ time: 0, pose: { ...REST_HUMANOID_POSE } });
  frames.push({ time: move.seconds, pose: { ...REST_HUMANOID_POSE } });
  return frames;
}

export type HumanoidSample = Record<HumanoidChannel, number> & { breathPhase: number };

/** Samples a move at `time` seconds. `frames` comes from resolveHumanoidKeys (worth computing once per move). */
export function sampleHumanoidMove(
  move: HumanoidMove,
  frames: ReturnType<typeof resolveHumanoidKeys>,
  time: number,
): HumanoidSample {
  const times = frames.map((frame) => frame.time);
  const sample = { ...REST_HUMANOID_POSE } as HumanoidSample;
  for (const channel of HUMANOID_CHANNELS) {
    const values = frames.map((frame) => frame.pose[channel]);
    sample[channel] = smoothValue(times, values, time, Boolean(move.loop), move.seconds);
  }
  let breathRate = move.breathRate ?? DEFAULT_BREATH_RATE;
  if (move.loop) breathRate = Math.max(1, Math.round(breathRate * move.seconds)) / move.seconds;
  sample.breathPhase = time * breathRate * Math.PI * 2;
  return sample;
}
