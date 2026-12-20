/**
 * Body choreography for the rigged creatures (dragons, phoenix, griffin, kitsune).
 * Their own embedded clips barely move the body (the hips never move, the chest only a few degrees), so they look
 * like statues. These moves drive the real bones instead: the dragon stands up, fills its chest, breathes fire and
 * sits back down; the phoenix folds its wings around itself and bursts back open.
 *
 * Plain data (no three.js) so it can be tested in node; src/components/creatureClips.ts turns a move into a clip.
 * Conventions (the model faces the camera along +Z):
 * - Angles are degrees, turned in the model's own space: pitch > 0 tips forward/down (a bow), < 0 rears back;
 *   turn > 0 looks to its left (our right); tilt/roll > 0 leans to our left.
 * - Wings are mirrored automatically: spread > 0 lifts both wing tips up, < 0 lowers them (a phoenix's wings rest
 *   raised, so it flaps with negative spread).
 * - Legs: pitch < 0 swings the foot forward (lifting a paw), > 0 back. tailCurl > 0 lifts a tail that points back.
 * - bodyLift is never negative: the feet would sink through the floor.
 * - Lift / forward are fractions of the model's height. Swell is a fraction (0.08 = chest 8% bigger).
 * - beat / wave / breath are amplitudes of fast cycles (wing beats, tail wave, breathing) that run at the move's
 *   own rates; keying the amplitude starts and stops them smoothly.
 */

export const MOVE_CHANNELS = [
  "bodyPitch",
  "bodyTurn",
  "bodyRoll",
  "bodyLift",
  "bodyForward",
  "chestPitch",
  "chestTurn",
  "chestSwell",
  "neckPitch",
  "neckTurn",
  "headPitch",
  "headTurn",
  "headTilt",
  "wingSpread",
  "wingSweep",
  "wingTipSpread",
  "beat",
  "tailCurl",
  "tailSwing",
  "wave",
  "frontLegs",
  "frontKnees",
  "backLegs",
  "backKnees",
  "breath",
] as const;
export type MoveChannel = (typeof MOVE_CHANNELS)[number];
export type MovePose = Partial<Record<MoveChannel, number>>;
export type MoveKey = [time: number, pose: MovePose];

export type CreatureMove = {
  /** Clip name (Hero3D and the showcases find clips by name). */
  name: string;
  seconds: number;
  /** Looping moves (idles) wrap around smoothly; others start and end at the rest pose. */
  loop?: boolean;
  /** A one-shot that ends on its last key instead of rest, because it hands straight over to the idle it matches. */
  holdEnd?: boolean;
  /** Cycles per second of the wing beat, tail wave and breathing (rounded so loops stay seamless). */
  beatRate?: number;
  waveRate?: number;
  breathRate?: number;
  keys: MoveKey[];
};

const DEFAULT_BEAT_RATE = 3;
const DEFAULT_WAVE_RATE = 0.7;
const DEFAULT_BREATH_RATE = 0.5;

/** Every channel at zero: the model's own modelled pose. */
export const REST_MOVE_POSE: Record<MoveChannel, number> = Object.fromEntries(
  MOVE_CHANNELS.map((channel) => [channel, 0]),
) as Record<MoveChannel, number>;

/** A calm idle all winged creatures share the shape of: breathing, looking around, tail swaying, wings settling. */
function idleMove(look: number, wings: number): CreatureMove {
  return {
    name: "Idle",
    seconds: 8,
    loop: true,
    waveRate: 0.5,
    breathRate: 0.5,
    keys: [
      [0, { breath: 0.035, wave: 10 }],
      [1.4, { headTurn: look, neckTurn: look * 0.4, headTilt: 6, headPitch: -4 }], // looks to one side, curious
      [2.6, { headTurn: look * 0.8, neckTurn: look * 0.3, headTilt: 10 }],
      [3.6, { headTurn: 0, neckTurn: 0, headTilt: 0, headPitch: 0, wingSpread: wings, chestPitch: -3 }], // stretches
      [4.4, { wingSpread: 0, chestPitch: 0 }],
      [5.6, { headTurn: -look, neckTurn: -look * 0.4, headTilt: -6, headPitch: 5 }], // the other way
      [6.8, { headTurn: -look * 0.6, neckTurn: -look * 0.2, headTilt: -2 }],
      [7.6, { headTurn: 0, neckTurn: 0, headTilt: 0, headPitch: 0 }],
    ],
  };
}


/**
 * The phoenix doesn't stand on the floor: it hovers just off the ground, wings beating slowly (the tips trail the
 * roots), legs tucked, rising and sinking a little while it looks around. 12 beats in the 8 s loop.
 */
function phoenixIdle(): CreatureMove {
  const look = 30;
  return {
    name: "Idle",
    seconds: 8,
    loop: true,
    beatRate: 1.5,
    waveRate: 0.5,
    breathRate: 0.5,
    keys: [
      [0, { breath: 0.03, wave: 10, beat: 18, wingSpread: -16, wingTipSpread: -6, bodyLift: 0, backLegs: 12, backKnees: -10, bodyPitch: -2 }],
      [1.4, { headTurn: look, neckTurn: look * 0.4, headTilt: 6, headPitch: -4, bodyLift: 0.03 }], // drifts up, looks aside
      [2.6, { headTurn: look * 0.8, neckTurn: look * 0.3, headTilt: 10, bodyLift: 0.01 }],
      [3.6, { headTurn: 0, neckTurn: 0, headTilt: 0, headPitch: 0, beat: 24, wingSpread: -20, bodyLift: 0.04 }], // a few stronger beats
      [4.6, { beat: 18, wingSpread: -16, bodyLift: 0 }],
      [5.6, { headTurn: -look, neckTurn: -look * 0.4, headTilt: -6, headPitch: 5, bodyLift: 0.02 }], // the other way
      [6.8, { headTurn: -look * 0.6, neckTurn: -look * 0.2, headTilt: -2, bodyLift: 0.01 }],
      [7.6, { headTurn: 0, neckTurn: 0, headTilt: 0, headPitch: 0, bodyLift: 0 }],
    ],
  };
}

/** Short fidgets a calm creature plays now and then, so its idle never loops the same way. */
export const FIDGET_MOVES = ["Yawn", "Shake", "Stretch"] as const;
/** Reactions and moods Hero3D can ask for by name. */
export const REACTION_MOVES = { happy: "Happy", sad: "Sad" } as const;
export const SLEEP_MOVE = "Sleep";

/**
 * The everyday pet moves every creature gets (reactions, sleep, fidgets).
 * `flap` is the direction its wings open: +1 for wings that rest folded (dragon, griffin),
 * -1 for wings that rest raised high (phoenix: they open by coming down).
 */
function petMoves(flap: number): CreatureMove[] {
  return [
    {
      // A right answer: two happy hops, wings flutter, tail wags, head wiggles.
      name: "Happy",
      seconds: 1.6,
      beatRate: 4,
      waveRate: 2,
      keys: [
        [0.25, { bodyPitch: 4, chestPitch: 2, headTilt: 10, wave: 22, beat: 12, wingSpread: 14 * flap, chestSwell: 0.05 }],
        [0.45, { bodyLift: 0.04, bodyPitch: -6, chestPitch: -4, headPitch: 6, headTilt: -8 }],
        [0.7, { bodyLift: 0, bodyPitch: 2, headTilt: 10 }],
        [0.9, { bodyLift: 0.025, bodyPitch: -4, headTilt: -8 }],
        [1.15, { bodyLift: 0, bodyPitch: 0, chestPitch: 0, headPitch: 0, headTilt: 4, beat: 0, wingSpread: 4 * flap, chestSwell: 0 }],
      ],
    },
    {
      // A wrong answer: a little sigh, head drops, wings and tail droop, then it perks back up.
      name: "Sad",
      seconds: 1.9,
      keys: [
        [0.2, { chestSwell: 0.04, neckPitch: -4 }], // breath in...
        [0.6, { chestSwell: -0.04, bodyPitch: 6, chestPitch: 4, neckPitch: 10, headPitch: 8, headTilt: 9, wingSpread: -10, tailCurl: -8, wave: 3 }], // ...sigh
        [1.2, { headTurn: -10, headTilt: 12 }],
        [1.55, { chestSwell: 0, bodyPitch: 1, chestPitch: 0, neckPitch: 2, headPitch: 0, headTurn: 0, headTilt: 2, wingSpread: 0, tailCurl: 0 }],
      ],
    },
    {
      // Curled up asleep: head down, wings tucked, slow deep breaths.
      name: SLEEP_MOVE,
      seconds: 6,
      loop: true,
      breathRate: 0.34,
      waveRate: 0.34,
      keys: [
        [0, { bodyPitch: 5, chestPitch: 4, neckPitch: 12, headPitch: 9, headTilt: 8, wingSpread: flap > 0 ? -6 : 18, tailCurl: -6, breath: 0.05, wave: 3 }],
        [3, { headTilt: 11, neckPitch: 13 }],
      ],
    },
    {
      name: "Yawn",
      seconds: 2.4,
      keys: [
        [0.7, { chestSwell: 0.08, chestPitch: -6, neckPitch: -14, headPitch: -10, headTilt: 6 }], // big yawn, chin up
        [1.3, { chestSwell: 0.06, neckPitch: -12, headPitch: -8 }],
        [1.7, { chestSwell: -0.02, chestPitch: 0, neckPitch: 2, headPitch: 2, headTilt: -6 }],
        [2.1, { chestSwell: 0, neckPitch: 0, headPitch: 0, headTilt: 0 }],
      ],
    },
    {
      // A quick shake, like a wet dog: body rolls side to side, head and wings follow.
      name: "Shake",
      seconds: 1.6,
      beatRate: 6,
      keys: [
        [0.2, { bodyRoll: 7, headTilt: -12, beat: 10, wave: 20 }],
        [0.4, { bodyRoll: -7, headTilt: 12 }],
        [0.6, { bodyRoll: 6, headTilt: -10 }],
        [0.8, { bodyRoll: -5, headTilt: 9 }],
        [1.0, { bodyRoll: 3, headTilt: -5 }],
        [1.25, { bodyRoll: 0, headTilt: 0, beat: 0, wave: 6 }],
      ],
    },
    {
      // A long stretch: front paws forward, wings wide, tail up.
      name: "Stretch",
      seconds: 2.6,
      keys: [
        [0.9, { bodyPitch: 10, chestPitch: 4, neckPitch: -6, headPitch: -8, frontLegs: -18, frontKnees: 10, wingSpread: 32 * flap, wingTipSpread: 14 * flap, tailCurl: 12 }],
        [1.5, { bodyPitch: 11, wingSpread: 36 * flap }],
        [2.2, { bodyPitch: 0, chestPitch: 0, neckPitch: 0, headPitch: 0, frontLegs: 0, frontKnees: 0, wingSpread: 0, wingTipSpread: 0, tailCurl: 0 }],
      ],
    },
  ];
}

export const CREATURE_MOVES: Record<string, CreatureMove[]> = {
  hero_dragon: [
    idleMove(28, 10),
    {
      // Sitting -> stands up tall -> deep breath in -> FIRE (sweeping) -> proud huff -> sits back down.
      name: "StandBreatheFire",
      seconds: 5.6,
      beatRate: 2.4,
      keys: [
        [0.35, { bodyPitch: 6, chestPitch: 6, neckPitch: 2, headPitch: -4, wingSpread: -6, breath: 0.03, wave: 8 }], // gathers itself
        [1.0, { bodyLift: 0.035, bodyPitch: -10, chestPitch: -6, neckPitch: -2, headPitch: 8, wingSpread: 25, tailCurl: -6 }], // up!
        [1.35, { bodyLift: 0.03, bodyPitch: -8, wingSpread: 20 }],
        [2.05, { chestSwell: 0.1, bodyPitch: -10, chestPitch: -6, neckPitch: -10, headPitch: 0, wingSpread: 40, wingTipSpread: 18, beat: 5, tailCurl: -8 }], // breathes in, chin up
        [2.4, { chestSwell: -0.03, bodyForward: 0.03, bodyPitch: -2, chestPitch: 8, neckPitch: 6, headPitch: -4, neckTurn: -18, headTurn: -6, wingSpread: 30, wingTipSpread: 8, beat: 0 }], // FIRE, looking ahead
        [3.0, { neckTurn: 0, headTurn: 0 }],
        [3.55, { neckTurn: 18, headTurn: 6, chestSwell: -0.02 }], // sweeps the flames across
        [3.85, { chestSwell: 0, bodyForward: 0, chestPitch: 0, neckPitch: -4, headPitch: 0, neckTurn: 0, headTurn: 0, wingSpread: 20 }],
        [4.15, { headTilt: 10, headPitch: -4 }], // proud huff of smoke
        [4.45, { headTilt: -5 }],
        [4.85, { bodyLift: 0, bodyPitch: 3, chestPitch: 3, neckPitch: 2, headPitch: -2, headTilt: 0, wingSpread: -4, wingTipSpread: 0, tailCurl: 3 }], // sits back down
        [5.15, { bodyLift: 0.006, bodyPitch: -1, chestPitch: -1, neckPitch: 0, headPitch: 0, wingSpread: 2, tailCurl: 0, wave: 4 }], // little bounce
      ],
    },
    ...petMoves(1),
  ],
  hero_fire_dragon: [
    idleMove(24, 12),
    {
      // Rears up on its hind legs, wings wide, ROARS, sweeps a firestorm, slams its front feet back down.
      name: "RearRoarFire",
      seconds: 5.0,
      beatRate: 2.6,
      keys: [
        [0.4, { bodyPitch: 6, chestPitch: 4, neckPitch: 6, headPitch: -6, frontKnees: 10, backKnees: 6, wingSpread: -6, breath: 0.03, wave: 10 }], // crouch
        [1.0, { bodyPitch: -22, bodyLift: 0.04, chestPitch: -4, neckPitch: -6, headPitch: 12, frontLegs: -25, frontKnees: 35, backLegs: 14, backKnees: -6, wingSpread: 45, wingTipSpread: 18, beat: 10, tailCurl: -8 }], // rears up, paws tucked
        [1.5, { chestSwell: 0.09, neckPitch: -10, headPitch: 8, beat: 14 }], // fills its chest
        [1.8, { chestSwell: -0.02, bodyPitch: -12, chestPitch: 8, neckPitch: 12, headPitch: 4, neckTurn: -26, headTurn: -8, beat: 4 }], // ROAR + fire
        [2.4, { neckTurn: 0, headTurn: 0 }],
        [3.0, { neckTurn: 26, headTurn: 8 }], // sweeps the firestorm
        [3.3, { chestSwell: 0, neckTurn: 0, headTurn: 0, neckPitch: -4, headPitch: 0, beat: 0 }],
        [3.7, { bodyPitch: 6, bodyLift: 0, chestPitch: 4, neckPitch: 4, headPitch: -4, frontLegs: 4, frontKnees: 8, backLegs: 0, backKnees: 6, wingSpread: 10, wingTipSpread: 0, tailCurl: 0 }], // SLAM down
        [4.1, { bodyPitch: -1, chestPitch: -1, neckPitch: -3, headPitch: 2, frontLegs: 0, frontKnees: 0, backKnees: 0, wingSpread: 4, wave: 6 }],
        [4.6, { headTilt: 8 }],
      ],
    },
    ...petMoves(1),
  ],
  hero_phoenix: [
    // Its wings rest raised high: a flap goes DOWN from there (negative spread), positive spread wraps them over it.
    phoenixIdle(),
    {
      // Rises flapping into the flames, wraps its wings around itself as it burns, bursts them wide open reborn,
      // cries out, flies off with its legs tucked, flares its wings to land.
      name: "Rebirth",
      seconds: 6.0,
      holdEnd: true, // glides straight back into its hovering idle (no landing, no settle)
      beatRate: 2.6,
      keys: [
        [0.5, { wingSpread: -26, wingTipSpread: -8, beat: 24, neckPitch: -8, headPitch: 2, backLegs: 12, backKnees: -10, breath: 0.02, wave: 12 }], // rises into the fire, flapping
        [1.3, { wingSpread: -22, beat: 18, bodyPitch: -4 }],
        [1.9, { wingSpread: 26, wingTipSpread: 18, wingSweep: 10, beat: 0, bodyPitch: 6, chestPitch: 4, neckPitch: 8, headPitch: 6, chestSwell: -0.05, backLegs: 0, backKnees: 0 }], // wraps itself up as it burns
        [2.9, { wingSpread: 28 }], // ash (hidden by the showcase scale)
        [3.3, { wingSpread: -55, wingTipSpread: -22, wingSweep: -6, bodyPitch: -6, chestPitch: -4, neckPitch: -12, headPitch: -4, chestSwell: 0.08 }], // BURSTS wide open
        [3.6, { wingSpread: -50, neckPitch: -14, headPitch: -6 }], // cries out
        [3.95, { chestSwell: 0.02, wingSweep: 0, wingSpread: -26, wingTipSpread: -8, beat: 26, bodyPitch: 0, chestPitch: 0, neckPitch: -6, headPitch: 2 }], // takes off
        [4.4, { bodyPitch: 12, bodyRoll: -12, neckPitch: -10, headPitch: -2, beat: 28, backLegs: 35, backKnees: -30 }], // soars, legs tucked
        [5.0, { bodyRoll: 12 }],
        [5.45, { bodyRoll: 0, bodyPitch: -2, beat: 20, wingSpread: -18, backLegs: 12, backKnees: -10, neckPitch: -2, headPitch: 0 }], // glides home
        // Back in its hover: the idle's opening pose, so the hand-over is seamless.
        [5.8, { bodyPitch: -2, beat: 18, wingSpread: -16, wingTipSpread: -6, wingSweep: 0, backLegs: 12, backKnees: -10, neckPitch: 0, headPitch: 0, chestSwell: 0, breath: 0.03, wave: 10 }],
      ],
    },
    ...petMoves(-1),
  ],
  hero_griffin: [
    idleMove(32, 10),
    {
      // Crouches, leaps into the sky beating its wings, banks round, throws its head back and SCREECHES, lands.
      name: "SoarScreech",
      seconds: 4.4,
      beatRate: 2.8,
      keys: [
        [0.35, { bodyPitch: 8, frontKnees: 8, backKnees: 6, wingSpread: 10, neckPitch: 8, headPitch: -4, breath: 0.03, wave: 10 }], // crouch
        [0.7, { bodyPitch: -14, frontLegs: -26, frontKnees: 30, backLegs: 26, backKnees: -18, wingSpread: 40, wingTipSpread: 20, beat: 22, neckPitch: -6, headPitch: 8 }], // leaps
        [1.2, { bodyPitch: 6, bodyRoll: -12, frontLegs: -18, frontKnees: 40, backLegs: 36, backKnees: -34, neckPitch: -4, headPitch: -2, beat: 26 }], // flies, legs tucked
        [1.7, { bodyRoll: 12 }],
        [2.1, { bodyRoll: 0, bodyPitch: -6, beat: 10, wingSpread: 50 }],
        [2.3, { neckPitch: -18, headPitch: -6, chestSwell: 0.08, wingTipSpread: 28 }], // throws its head back...
        [2.55, { neckPitch: 12, headPitch: 2, chestSwell: -0.03, beat: 18 }], // ...SCREECH
        [2.95, { neckPitch: 0, headPitch: 2, chestSwell: 0, beat: 20 }],
        [3.45, { bodyPitch: -12, frontLegs: -22, frontKnees: 10, backLegs: -6, backKnees: 6, wingSpread: 46, beat: 12 }], // flares, reaching down
        [3.6, { bodyPitch: 6, frontLegs: 4, frontKnees: 8, backLegs: 0, backKnees: 6, wingSpread: 14, wingTipSpread: 4, beat: 0 }], // lands
        [3.95, { bodyPitch: 0, frontLegs: 0, frontKnees: 0, backKnees: 0, wingSpread: 6, neckPitch: -4, headTilt: 10 }],
      ],
    },
    ...petMoves(1),
  ],
  hero_kitsune: [
    idleMove(34, 0),
    {
      // Play-bow, a bouncy hop, tails swept up over its back while it calls the foxfire, a vanishing pop back.
      // Its tails rest fanned up: tailCurl < 0 sweeps them further up and over, > 0 lays them back.
      name: "FoxfireCall",
      seconds: 4.4,
      waveRate: 1.2,
      keys: [
        [0.35, { bodyPitch: 12, frontLegs: -16, frontKnees: 20, neckPitch: 4, headPitch: -12, headTilt: 14, tailCurl: -10, wave: 18 }], // play-bow, tails high
        [0.65, { bodyPitch: -10, bodyLift: 0.05, frontLegs: -26, frontKnees: 26, backLegs: 18, backKnees: -10, neckPitch: -2, headPitch: 6, headTilt: 0 }], // hop!
        [0.95, { bodyPitch: 3, bodyLift: 0, frontLegs: 4, frontKnees: 6, backLegs: 0, backKnees: 6, neckPitch: 0, headPitch: -2 }], // lands
        [1.3, { bodyPitch: -6, chestPitch: -4, neckPitch: -10, headPitch: -2, tailCurl: -16, wave: 24, chestSwell: 0.06, frontKnees: 0, backKnees: 0, frontLegs: 0 }], // calls the spirit flames
        [2.0, { headTurn: 18, headTilt: 10, neckTurn: 8 }],
        [2.4, { headTurn: -18, headTilt: -10, neckTurn: -8 }],
        [2.6, { headTurn: 0, headTilt: 0, neckTurn: 0, bodyPitch: 4, chestPitch: 0, neckPitch: 0, headPitch: 0, chestSwell: 0 }], // vanishes (hidden by the show)
        [3.3, { bodyPitch: -6, bodyLift: 0.03, neckPitch: -6, headPitch: 6, headTilt: 16, tailCurl: -10 }], // pops back, pleased
        [3.8, { bodyPitch: 0, bodyLift: 0, neckPitch: 0, headPitch: 0, headTilt: 6, tailCurl: -4, wave: 12 }],
      ],
    },
    ...petMoves(1),
  ],
};

export function creatureMoves(heroId: string): CreatureMove[] {
  return CREATURE_MOVES[heroId] ?? [];
}

/** Each channel's value at each key (keys carry forward what they leave out); one-shot moves start and end at rest. */
export function resolveMoveKeys(move: CreatureMove): { time: number; pose: Record<MoveChannel, number> }[] {
  const frames: { time: number; pose: Record<MoveChannel, number> }[] = [];
  let current = { ...REST_MOVE_POSE };
  for (const [time, pose] of move.keys) {
    current = { ...current, ...pose };
    frames.push({ time, pose: current });
  }
  if (move.loop) return frames;
  if (frames.length === 0 || frames[0].time > 0) frames.unshift({ time: 0, pose: { ...REST_MOVE_POSE } });
  frames.push({ time: move.seconds, pose: move.holdEnd ? { ...current } : { ...REST_MOVE_POSE } });
  return frames;
}

/**
 * Smooth (cubic) interpolation through the key values: motion flows through in-between keys instead of stopping at
 * each one, but settles (zero speed) on turning points, so a pose that peaks holds for a moment like real animation.
 */
export function smoothValue(times: number[], values: number[], time: number, loop: boolean, seconds: number): number {
  const count = values.length;
  if (count === 1) return values[0];
  // For a loop, the key list repeats every `seconds`.
  const at = (index: number) => {
    if (!loop) {
      const clamped = Math.min(count - 1, Math.max(0, index));
      return { t: times[clamped], v: values[clamped] };
    }
    const wraps = Math.floor(index / count);
    const wrapped = index - wraps * count;
    return { t: times[wrapped] + wraps * seconds, v: values[wrapped] };
  };
  let local = time;
  if (loop) {
    local = ((time % seconds) + seconds) % seconds;
    if (local < times[0]) local += seconds;
  } else if (time <= times[0]) return values[0];
  else if (time >= times[count - 1]) return values[count - 1];

  let index = 0;
  while (index < count - 1 && at(index + 1).t <= local) index += 1;
  const p0 = at(index - 1);
  const p1 = at(index);
  const p2 = at(index + 1);
  const p3 = at(index + 2);
  const span = p2.t - p1.t;
  if (span <= 0) return p2.v;

  const slope = (before: { t: number; v: number }, here: { t: number; v: number }, after: { t: number; v: number }) => {
    const isTurningPoint = (here.v - before.v) * (after.v - here.v) <= 0;
    if (isTurningPoint || after.t === before.t) return 0;
    return (after.v - before.v) / (after.t - before.t);
  };
  const slopeStart = slope(p0, p1, p2) * span;
  const slopeEnd = slope(p1, p2, p3) * span;
  const u = (local - p1.t) / span;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * p1.v + (u3 - 2 * u2 + u) * slopeStart + (-2 * u3 + 3 * u2) * p2.v + (u3 - u2) * slopeEnd
  );
}

/** Rounds a cycle rate so a looping move holds a whole number of cycles (no hitch where it wraps). */
function cycleRate(move: CreatureMove, rate: number): number {
  if (!move.loop) return rate;
  return Math.max(1, Math.round(rate * move.seconds)) / move.seconds;
}

/** The keyed channel values and cycle phases at `time` (all plain numbers; the clip builder poses bones from it). */
export type MoveSample = Record<MoveChannel, number> & { beatPhase: number; wavePhase: number; breathPhase: number };

/** Samples a move at `time` seconds. `frames` comes from resolveMoveKeys (worth computing once per move). */
export function sampleMove(
  move: CreatureMove,
  frames: ReturnType<typeof resolveMoveKeys>,
  time: number,
): MoveSample {
  const times = frames.map((frame) => frame.time);
  const sample = { ...REST_MOVE_POSE } as MoveSample;
  for (const channel of MOVE_CHANNELS) {
    const values = frames.map((frame) => frame.pose[channel]);
    sample[channel] = smoothValue(times, values, time, Boolean(move.loop), move.seconds);
  }
  const fullTurn = Math.PI * 2;
  sample.beatPhase = time * cycleRate(move, move.beatRate ?? DEFAULT_BEAT_RATE) * fullTurn;
  sample.wavePhase = time * cycleRate(move, move.waveRate ?? DEFAULT_WAVE_RATE) * fullTurn;
  sample.breathPhase = time * cycleRate(move, move.breathRate ?? DEFAULT_BREATH_RATE) * fullTurn;
  return sample;
}
