/**
 * "It's yours!" performances: what each 3D hero does right after it's bought in the store.
 * Played by Hero3D (see its `showKey` prop): a timed body motion, optional animation clips and particle effects.
 *
 * Plain data (no three.js) so it can be tested in node. Conventions:
 * - Times are seconds from the start of the show.
 * - The model faces the camera along +Z, feet on the floor at y = 0.
 * - Distances (x / y / z, anchors) are fractions of the model's own size, so one recipe fits any model scale:
 *   x and z are -0.5..0.5 of its width / depth, y is 0..1 of its height.
 * - Angles are radians: rx > 0 tips the head toward the camera (a bow), rx < 0 leans back (rearing up);
 *   ry turns it to its left (our right); rz rolls it (banking).
 */

import { smootherstep } from "../lib/animPrinciples.ts";

/** One body pose. Every channel is optional: a key keeps the previous key's value for channels it leaves out. */
export type ShowPose = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  /** Uniform scale (1 = normal). */
  s?: number;
  /** Extra vertical stretch (squash < 1 < stretch). */
  sy?: number;
  /** Camera distance multiplier, so flights stay in frame (1 = normal framing). */
  zoom?: number;
  /** Fast wing-beat bob strength (0-1). */
  flutter?: number;
  /** Ground-shake strength (0-1), for roars and slams. */
  shake?: number;
};

export type ShowKey = [time: number, pose: ShowPose];

/** The particle effects Hero3D knows how to draw. */
export const SHOW_FX = [
  "fire", // flame stream along `dir`
  "embers", // glowing orange specks drifting up
  "flameColumn", // fire licking up from the feet
  "fireball", // big round burst of fire
  "sparkles", // gold & white twinkles bursting out
  "rainbow", // rainbow sparkles spiralling up around the body
  "leaves", // green leaves bursting up then fluttering down
  "petals", // pink & white blossom petals
  "feathers", // golden feathers drifting down from above
  "ash", // grey ash flakes puffing out, then drifting down
  "smoke", // grey puff
  "shadow", // dark purple-black smoke
  "dust", // a ring of dust kicked up from the floor
  "foxfire", // flickering spirit flames circling the body
  "magic", // violet sparkles swirling up
  "wisps", // ghostly green wisps swirling up
  "sparks", // electric blue sparks
  "bones", // bone-white chips scattering
  "arrow", // a golden streak flying along `dir`
  "notes", // little bright confetti bits popping up (party / dance)
  "shockwave", // a ring that expands from the anchor (flat on the floor at "feet", facing `dir` elsewhere)
] as const;
export type ShowFx = (typeof SHOW_FX)[number];

/**
 * Named points on the model. A string is a bone/node name (three.js drops dots: "handslot.r" -> "handslotr").
 * `{ bone, at }` is a point in the model's box (`at`, measured in the rest pose) that then moves and turns with the
 * bone, so a dragon's fire comes out of its mouth and follows its head; a burst's `dir` turns with the bone too.
 */
export type ShowAnchor = [x: number, y: number, z: number] | string | { bone: string; at: [x: number, y: number, z: number] };
export type ShowAnchors = Record<string, ShowAnchor>;

export type ShowBurst = {
  fx: ShowFx;
  /** Start time (s). */
  at: number;
  /** Keep emitting for this long (s). Left out: one burst. */
  for?: number;
  /** Anchor name (see DEFAULT_ANCHORS / the hero's `anchors`). Default "center". */
  from?: string;
  /** Direction in the model's own space (it turns with the model). Default straight forward [0, 0, 1]. */
  dir?: [number, number, number];
  /** Effect strength multiplier (particle count / rate). Default 1. */
  amount?: number;
};

/**
 * An animation clip step for rigged models: the first clip matching `clip` plays from `from`, stretched to end at
 * `to`, or with `loop` repeating at its own speed (wing beats, a trot) until the next step.
 */
export type ShowClip = { clip: RegExp; from: number; to: number; loop?: boolean };

export type HeroShowcase = {
  /** Shown under the hero: what it's doing. */
  caption: string;
  seconds: number;
  keys: ShowKey[];
  clips?: ShowClip[];
  bursts: ShowBurst[];
  anchors?: ShowAnchors;
};

export const DEFAULT_ANCHORS: ShowAnchors = {
  feet: [0, 0, 0],
  center: [0, 0.5, 0],
  head: [0, 0.9, 0.15],
  mouth: [0, 0.8, 0.4],
  above: [0, 1.25, 0],
};

/** KayKit adventurers & skeletons: anchors follow the rig's bones. */
const KAYKIT_ANCHORS: ShowAnchors = { hand: "handslotr", handLeft: "handslotl", chest: "chest", head: "head" };

export const HERO_SHOWCASES: Record<string, HeroShowcase> = {
  // ---------- Winged & magical creatures: their bodies move through the clips built in creatureMoves.ts ----------
  hero_dragon: {
    caption: "Stands up, breathes fire, then sits back down!",
    seconds: 5.6,
    anchors: { mouth: { bone: "head", at: [0, 0.66, 0.42] } },
    clips: [{ clip: /^StandBreatheFire$/, from: 0, to: 5.6 }],
    keys: [
      [1.0, { zoom: 1.15 }], // room to stand up tall
      [4.9, { zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.95, from: "feet", amount: 0.5 },
      { fx: "embers", at: 1.9, for: 0.45, from: "mouth", amount: 0.5 },
      { fx: "fire", at: 2.35, for: 1.45, from: "mouth", dir: [0, -0.12, 1] },
      { fx: "embers", at: 2.6, for: 1.2, from: "mouth", amount: 0.8 },
      { fx: "smoke", at: 4.1, from: "mouth", amount: 0.5 },
      { fx: "dust", at: 4.85, from: "feet", amount: 0.8 },
    ],
  },
  hero_fire_dragon: {
    caption: "Rears up, roars and sweeps a firestorm!",
    seconds: 5.0,
    anchors: { mouth: { bone: "head", at: [0.06, 0.8, 0.42] } },
    clips: [{ clip: /^RearRoarFire$/, from: 0, to: 5.0 }],
    keys: [
      [1.0, { zoom: 1.25 }],
      [1.8, { shake: 0.35 }], // the roar
      [3.2, { shake: 0 }],
      [3.7, { shake: 0.9 }], // front feet slam down
      [4.0, { shake: 0 }],
      [4.5, { zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.4, from: "feet", amount: 0.5 },
      { fx: "embers", at: 1.4, for: 0.4, from: "mouth", amount: 0.8 },
      { fx: "fire", at: 1.8, for: 1.5, from: "mouth", dir: [0, -0.2, 1], amount: 1.3 },
      { fx: "shockwave", at: 1.8, from: "mouth" },
      { fx: "embers", at: 2.6, for: 1.0, from: "center", amount: 1.2 },
      { fx: "dust", at: 3.7, from: "feet", amount: 1.4 },
      { fx: "shockwave", at: 3.7, from: "feet" },
    ],
  },
  hero_phoenix: {
    caption: "Burns to ash, is reborn and soars off in flames!",
    seconds: 6.0,
    anchors: { tail: { bone: "tail1", at: [0, 0.3, -0.25] } },
    clips: [{ clip: /^Rebirth$/, from: 0, to: 6.0 }],
    keys: [
      [0.5, { y: 0.1, zoom: 1.3 }], // rises on a column of fire, wings wide
      [1.3, { y: 0.14, s: 1.04 }],
      [1.9, { s: 0.6, sy: 0.75, y: 0.06 }], // wraps its wings round itself and burns down...
      [2.25, { s: 0.01, sy: 1, y: 0 }], // ...to a pile of ash
      [3.0, { s: 0.01 }], // the ash smoulders
      [3.35, { s: 1.15, y: 0.12 }], // bursts out of the ash, wings flung open
      [3.7, { s: 1 }],
      [4.4, { y: 0.75, x: 0.35, s: 0.7, ry: 0.4, zoom: 1.7 }], // soars off, wings beating
      [5.0, { y: 0.7, x: -0.35, ry: -0.4 }],
      [5.5, { y: 0.04, x: 0, s: 1, ry: 0, zoom: 1.1 }], // swoops home into its hover (no landing)
      [5.85, { y: 0, zoom: 1 }],
    ],
    bursts: [
      { fx: "flameColumn", at: 0.1, for: 2.0, from: "feet" },
      { fx: "fire", at: 1.0, for: 1.1, from: "center", dir: [0, 1, 0], amount: 0.5 },
      { fx: "embers", at: 0.4, for: 1.8, from: "center" },
      { fx: "ash", at: 1.95, from: "center", amount: 1.3 },
      { fx: "ash", at: 2.0, for: 1.2, from: "center", amount: 0.5 },
      { fx: "embers", at: 2.2, for: 1.1, from: "feet", amount: 0.5 },
      { fx: "fireball", at: 3.25, from: "center", amount: 1.2 },
      { fx: "shockwave", at: 3.3, from: "feet" },
      { fx: "sparkles", at: 3.35, from: "center", amount: 1.2 },
      { fx: "fire", at: 3.8, for: 1.6, from: "tail", dir: [0, -0.3, -1], amount: 0.8 },
      { fx: "embers", at: 3.8, for: 1.8, from: "center", amount: 1.2 },
    ],
  },
  hero_griffin: {
    caption: "Soars, screeches and sheds golden feathers!",
    seconds: 4.4,
    anchors: { mouth: { bone: "head", at: [0.05, 0.86, 0.4] } },
    clips: [{ clip: /^SoarScreech$/, from: 0, to: 4.4 }],
    keys: [
      [0.4, { y: 0 }], // crouches (its legs bend)
      [0.75, { y: 0.3, zoom: 1.45 }], // leaps, wings beating
      [1.2, { y: 0.45, x: 0.15 }], // banks round the sky
      [1.7, { y: 0.5, x: -0.15 }],
      [2.1, { y: 0.42, x: 0 }],
      [2.55, { shake: 0.4 }], // SCREECH
      [2.95, { shake: 0 }],
      [3.45, { y: 0.08 }], // flares and reaches down to land
      [3.6, { y: 0, zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.7, from: "feet" },
      { fx: "feathers", at: 0.9, for: 2.5, from: "above" },
      { fx: "shockwave", at: 2.55, from: "mouth" },
      { fx: "sparkles", at: 2.55, from: "mouth", amount: 0.6 },
      { fx: "dust", at: 3.6, from: "feet", amount: 1.2 },
    ],
  },
  hero_unicorn: {
    caption: "Leaps, kicks up its heels and casts rainbow magic!",
    seconds: 4.2,
    anchors: { horn: [0, 0.97, 0.34] },
    clips: [
      { clip: /^Leap$/, from: 0.2, to: 1.4 },
      { clip: /^Kick$/, from: 1.4, to: 2.6 },
      { clip: /^Idle_Look$/, from: 2.6, to: 4.2 },
    ],
    keys: [
      [0.35, { ry: 1.15 }], // turn side-on for the leap
      [0.8, { y: 0.12 }],
      [1.3, { y: 0, shake: 0.35 }], // land
      [1.5, { shake: 0 }],
      [1.8, { ry: 0.6 }], // half turned, so the kick shows
      [2.6, { ry: 0 }],
      [2.8, { s: 1.05 }], // proud horn glow
      [3.8, { s: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 1.3, from: "feet" },
      { fx: "shockwave", at: 1.3, from: "feet" },
      { fx: "dust", at: 2.0, from: "feet", amount: 0.6 }, // hooves kick up dirt
      { fx: "sparkles", at: 2.7, from: "horn" },
      { fx: "rainbow", at: 2.7, for: 1.3, from: "feet" },
      { fx: "magic", at: 2.8, for: 1.0, from: "horn", amount: 0.5 },
    ],
  },
  hero_spirit_stag: {
    caption: "Bows deeply and its antlers bloom!",
    seconds: 4.2,
    anchors: { antlers: [0, 0.92, 0.05] },
    clips: [
      { clip: /^Graze$/, from: 0.2, to: 1.8 },
      { clip: /^Idle_Look$/, from: 1.8, to: 3.2 },
      { clip: /^Gallop$/, from: 3.2, to: 3.9, loop: true },
    ],
    keys: [
      [0.7, { z: 0.04 }], // a slow, deep bow
      [1.8, { z: 0, s: 1.04, y: 0.03 }], // rise proudly
      [3.2, { s: 1, y: 0 }],
      [3.55, { ry: 0.5 }], // a playful trot
      [3.9, { ry: 0 }],
    ],
    bursts: [
      { fx: "leaves", at: 1.75, from: "antlers", amount: 1.2 },
      { fx: "petals", at: 1.8, for: 1.6, from: "antlers" },
      { fx: "rainbow", at: 1.9, for: 1.3, from: "feet", amount: 0.5 },
      { fx: "dust", at: 3.4, from: "feet", amount: 0.5 },
    ],
  },
  hero_kitsune: {
    caption: "Summons dancing foxfire!",
    seconds: 4.4,
    clips: [{ clip: /^FoxfireCall$/, from: 0, to: 4.4 }],
    keys: [
      [2.45, { s: 1 }],
      [2.65, { s: 0.01 }], // vanishes in a puff...
      [3.05, { s: 0.01 }],
      [3.3, { s: 1.1 }], // ...and pops back
      [3.55, { s: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.95, from: "feet", amount: 0.5 },
      { fx: "foxfire", at: 1.25, for: 1.35, from: "center" },
      { fx: "smoke", at: 2.55, from: "center" },
      { fx: "magic", at: 3.15, from: "center", amount: 0.7 },
      { fx: "sparkles", at: 3.2, from: "center", amount: 0.8 },
    ],
  },

  // ---------- Animated animals & machines (their own clips + motion on top) ----------
  hero_fox: {
    caption: "Sniffs around, then pounces!",
    seconds: 3.6,
    anchors: { head: "Head" },
    clips: [
      { clip: /Idle_2_HeadLow/i, from: 0, to: 1.3 },
      { clip: /Gallop_Jump/i, from: 1.3, to: 2.3 },
      { clip: /Jump_ToIdle/i, from: 2.3, to: 3.0 },
    ],
    keys: [
      [1.3, { zoom: 1.3 }],
      [1.75, { y: 0.14, z: 0.12, rx: -0.15 }], // the pounce (on top of the clip's own leap)
      [2.2, { y: 0, z: 0.05, rx: 0.08 }],
      [2.5, { rx: 0, z: 0, zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 1.35, from: "feet", amount: 0.6 },
      { fx: "leaves", at: 2.2, from: "feet" },
      { fx: "dust", at: 2.2, from: "feet" },
      { fx: "sparkles", at: 2.4, from: "head", amount: 0.5 },
    ],
  },
  hero_trex: {
    caption: "Lets out a mighty ROAR!",
    seconds: 3.8,
    anchors: { mouth: "Head" },
    clips: [
      { clip: /TRex_Attack/i, from: 0.2, to: 1.8 },
      { clip: /TRex_Jump/i, from: 2.0, to: 3.2 },
    ],
    keys: [
      [0.5, { rx: -0.08, zoom: 1.1 }],
      [0.85, { rx: 0.04, shake: 0.9 }], // ROAR
      [1.7, { shake: 0, rx: 0 }],
      [2.6, { y: 0.18 }], // stomp jump
      [2.95, { y: 0, shake: 1 }],
      [3.3, { shake: 0, zoom: 1 }],
    ],
    bursts: [
      { fx: "shockwave", at: 0.85, from: "mouth" },
      { fx: "shockwave", at: 1.15, from: "mouth" },
      { fx: "dust", at: 0.85, for: 0.7, from: "feet", amount: 0.5 },
      { fx: "dust", at: 2.95, from: "feet", amount: 1.4 },
      { fx: "shockwave", at: 2.95, from: "feet" },
    ],
  },
  hero_mech: {
    caption: "Powers up and busts a move!",
    seconds: 4.2,
    anchors: { chest: "Chest", head: "Head" },
    clips: [
      { clip: /^Yes$/i, from: 0.2, to: 1.3 },
      { clip: /^Dance$/i, from: 1.3, to: 3.9 },
    ],
    keys: [
      [0.3, { sy: 0.94 }], // power up
      [0.7, { sy: 1.04, s: 1.04 }],
      [1.1, { sy: 1, s: 1 }],
    ],
    bursts: [
      { fx: "sparks", at: 0.3, for: 0.8, from: "chest" },
      { fx: "shockwave", at: 1.0, from: "feet" },
      { fx: "notes", at: 1.4, for: 2.4, from: "head" },
      { fx: "sparks", at: 3.4, from: "head", amount: 0.6 },
    ],
  },

  // ---------- KayKit adventurers: their moves are built in humanoidMoves.ts ----------
  hero_knight: {
    caption: "Swings its sword, bashes with its shield and salutes!",
    seconds: 3.6,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^SwordCombo$/, from: 0, to: 3.6 }],
    keys: [
      [0.7, { zoom: 1.1 }],
      [1.0, { shake: 0.4 }], // the slash lands
      [1.2, { shake: 0 }],
      [3.2, { zoom: 1 }],
    ],
    bursts: [
      { fx: "sparkles", at: 1.0, from: "hand", amount: 0.7 },
      { fx: "dust", at: 1.0, from: "feet", amount: 0.4 },
      { fx: "shockwave", at: 1.8, from: "handLeft" },
      { fx: "sparkles", at: 2.6, from: "hand", amount: 0.6 },
    ],
  },
  hero_mage: {
    caption: "Gathers a spell, lifts it high and lets it fly!",
    seconds: 3.4,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^Spellcast$/, from: 0, to: 3.4 }],
    keys: [[1.2, { zoom: 1.15 }], [3.2, { zoom: 1 }]],
    bursts: [
      { fx: "magic", at: 0.3, for: 0.9, from: "hand" },
      { fx: "magic", at: 0.3, for: 0.9, from: "handLeft", amount: 0.6 },
      { fx: "sparkles", at: 1.2, from: "above", amount: 0.8 },
      { fx: "shockwave", at: 1.8, from: "hand" },
      { fx: "magic", at: 1.8, for: 0.8, from: "hand", amount: 1.2 },
    ],
  },
  hero_rogue: {
    caption: "Vanishes in smoke, then strikes with both daggers!",
    seconds: 4.2,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^DaggerFlurry$/, from: 1.1, to: 4.1 }],
    keys: [
      [0.35, { s: 1 }],
      [0.55, { s: 0.01 }], // poof
      [0.95, { s: 0.01 }],
      [1.15, { s: 1 }], // back again, low and ready
    ],
    bursts: [
      { fx: "smoke", at: 0.35, from: "center", amount: 1.2 },
      { fx: "smoke", at: 0.95, from: "center", amount: 0.7 },
      { fx: "sparkles", at: 1.82, from: "hand", amount: 0.5 },
      { fx: "sparkles", at: 2.17, from: "handLeft", amount: 0.5 },
      { fx: "shockwave", at: 2.5, from: "hand" },
      { fx: "dust", at: 2.5, from: "feet", amount: 0.5 },
    ],
  },
  hero_barbarian: {
    caption: "Swings its axe overhead, slams the ground and roars!",
    seconds: 3.4,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^AxeSlam$/, from: 0, to: 3.4 }],
    keys: [
      [0.5, { zoom: 1.2 }],
      [0.9, { y: 0.15 }],
      [1.45, { y: 0, shake: 1 }], // SLAM
      [1.9, { shake: 0 }],
      [2.6, { zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 1.45, from: "feet", amount: 1.6 },
      { fx: "shockwave", at: 1.45, from: "feet" },
      { fx: "shockwave", at: 1.65, from: "feet" },
      { fx: "bones", at: 1.45, from: "feet", amount: 0.6 },
      { fx: "shockwave", at: 2.4, from: "head" }, // the roar
    ],
  },
  hero_ranger: {
    caption: "Draws the bow, takes aim and looses a golden arrow!",
    seconds: 3.2,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^BowShot$/, from: 0, to: 3.2 }],
    keys: [[0.3, { ry: -0.5, zoom: 1.1 }], [2.4, { ry: -0.5 }], [3.0, { ry: 0, zoom: 1 }]],
    bursts: [
      { fx: "sparkles", at: 0.9, from: "handLeft", amount: 0.3 },
      { fx: "arrow", at: 1.45, from: "handLeft", dir: [0, 0.1, 1] },
      { fx: "leaves", at: 1.45, from: "handLeft", amount: 0.5 },
      { fx: "sparkles", at: 2.5, from: "chest", amount: 0.8 },
    ],
  },

  // ---------- KayKit skeletons ----------
  hero_skeleton_minion: {
    caption: "Claws its way out of the ground and rattles its bones!",
    seconds: 3.8,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Spawn_Ground$/i, from: 0, to: 1.8 },
      { clip: /^Rattle$/, from: 1.9, to: 3.7 },
    ],
    keys: [[0, { y: -0.35 }], [1.2, { y: 0 }]],
    bursts: [
      { fx: "dust", at: 0, for: 1.2, from: "feet", amount: 0.8 },
      { fx: "bones", at: 0.2, for: 0.8, from: "feet", amount: 0.5 },
      { fx: "bones", at: 2.1, for: 0.6, from: "chest", amount: 0.3 },
      { fx: "wisps", at: 2.95, for: 0.8, from: "head", amount: 0.6 },
    ],
  },
  hero_skeleton_knight: {
    caption: "Falls to pieces, rebuilds itself and raises its sword!",
    seconds: 5.4,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Death_A$/i, from: 0, to: 1.4 },
      { clip: /^Spawn_Ground$/i, from: 1.8, to: 3.6 },
      { clip: /^SwordRaise$/, from: 3.6, to: 5.4 },
    ],
    keys: [],
    bursts: [
      { fx: "bones", at: 0.9, from: "center", amount: 1.4 },
      { fx: "dust", at: 1.0, from: "feet" },
      { fx: "wisps", at: 1.6, for: 1.4, from: "feet" },
      { fx: "sparkles", at: 4.1, from: "hand", amount: 0.8 },
    ],
  },
  hero_skeleton_mage: {
    caption: "Gathers ghostly wisps and hurls a spell!",
    seconds: 3.6,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^Spellcast$/, from: 0, to: 3.4 }],
    keys: [[1.2, { zoom: 1.1 }], [3.3, { zoom: 1 }]],
    bursts: [
      { fx: "wisps", at: 0.3, for: 1.4, from: "feet", amount: 1.3 },
      { fx: "magic", at: 0.4, for: 0.8, from: "hand", amount: 0.6 },
      { fx: "shockwave", at: 1.8, from: "hand" },
      { fx: "wisps", at: 1.8, for: 0.8, from: "hand", amount: 0.8 },
    ],
  },
  hero_skeleton_rogue: {
    caption: "Melts into shadow, drops in and strikes!",
    seconds: 5.2,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Spawn_Air$/i, from: 1.0, to: 2.2 },
      { clip: /^DaggerFlurry$/, from: 2.2, to: 5.2 },
    ],
    keys: [
      [0.3, { s: 1 }],
      [0.55, { s: 0.01, sy: 0.3 }], // sink into the shadow
      [1.0, { s: 0.01, sy: 1 }],
      [1.2, { s: 1 }],
    ],
    bursts: [
      { fx: "shadow", at: 0.3, from: "feet", amount: 1.2 },
      { fx: "shadow", at: 0.95, from: "center" },
      { fx: "sparkles", at: 2.92, from: "hand", amount: 0.4 },
      { fx: "sparkles", at: 3.27, from: "handLeft", amount: 0.4 },
      { fx: "shadow", at: 3.6, from: "hand", amount: 0.6 },
    ],
  },
};

/** The neutral pose: what every channel returns to. */
export const REST_POSE: Required<ShowPose> = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sy: 1, zoom: 1, flutter: 0, shake: 0 };
const CHANNELS = Object.keys(REST_POSE) as (keyof ShowPose)[];

export function heroShowcase(heroId: string): HeroShowcase | undefined {
  return HERO_SHOWCASES[heroId];
}

/** Slow in & slow out between key poses (no speed or acceleration jump at either key). */
const ease = smootherstep;

/**
 * Every channel's value at each key (keys carry forward what they leave out), starting and ending at rest.
 * Worth caching per show: it is a little work, and the pose is needed every frame.
 */
export function resolveKeys(show: HeroShowcase): { time: number; pose: Required<ShowPose> }[] {
  const frames = [{ time: 0, pose: { ...REST_POSE } }];
  for (const [time, pose] of show.keys) {
    const last = frames[frames.length - 1].pose;
    const next = { ...last, ...pose };
    if (time <= 0) frames[0] = { time: 0, pose: next };
    else frames.push({ time, pose: next });
  }
  frames.push({ time: show.seconds, pose: { ...REST_POSE } });
  return frames;
}

/** The body pose `time` seconds into a show (each channel eased between keys). Writes into `out`. */
export function showPoseAt(
  frames: { time: number; pose: Required<ShowPose> }[],
  time: number,
  out: Required<ShowPose> = { ...REST_POSE },
): Required<ShowPose> {
  let i = 0;
  while (i < frames.length - 2 && frames[i + 1].time <= time) i += 1;
  const a = frames[i];
  const b = frames[Math.min(i + 1, frames.length - 1)];
  const span = b.time - a.time;
  const t = span > 0 ? ease(Math.min(1, Math.max(0, (time - a.time) / span))) : 1;
  for (const channel of CHANNELS) out[channel] = a.pose[channel] + (b.pose[channel] - a.pose[channel]) * t;
  return out;
}
