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

/** Named points on the model. A string is a bone/node name (three.js drops dots: "handslot.r" -> "handslotr"). */
export type ShowAnchor = [x: number, y: number, z: number] | string;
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
  // ---------- Winged & magical creatures (single static meshes: the motion is all procedural) ----------
  hero_dragon: {
    caption: "Takes flight and breathes fire!",
    seconds: 4.2,
    anchors: { mouth: [0, 0.66, 0.42] },
    clips: [
      { clip: /^Fly$/, from: 0.45, to: 1.45, loop: true },
      { clip: /^Roar$/, from: 1.45, to: 2.75 },
      { clip: /^Fly$/, from: 2.75, to: 3.85, loop: true },
    ],
    keys: [
      [0.35, { sy: 0.82, y: 0 }], // crouch
      [0.6, { sy: 1.12, y: 0.32, rx: -0.12, zoom: 1.45, flutter: 1 }], // launch
      [1.0, { sy: 1, y: 0.42, rx: 0 }],
      [1.3, { ry: -0.85, y: 0.4, x: -0.06 }], // turn to the side...
      [1.45, { rx: -0.22 }], // ...rear back to inhale
      [1.7, { rx: 0.12 }], // FIRE
      [2.6, { rx: 0.05, ry: -0.6 }],
      [2.85, { ry: 0, x: 0, rx: 0 }],
      [3.15, { x: 0.22, rz: -0.35, y: 0.48 }], // happy swoop
      [3.45, { x: -0.18, rz: 0.3, y: 0.38 }],
      [3.75, { x: 0, rz: 0, y: 0.08, flutter: 0.6, zoom: 1.15 }],
      [3.9, { y: 0, sy: 0.85, flutter: 0 }], // land
      [4.05, { sy: 1.05, zoom: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.55, from: "feet" },
      { fx: "embers", at: 1.4, for: 0.3, from: "mouth", amount: 0.6 },
      { fx: "fire", at: 1.65, for: 0.95, from: "mouth", dir: [0, -0.12, 1] },
      { fx: "embers", at: 2.0, for: 1.0, from: "mouth", amount: 0.8 },
      { fx: "dust", at: 3.88, from: "feet" },
      { fx: "sparkles", at: 3.95, from: "center", amount: 0.7 },
    ],
  },
  hero_fire_dragon: {
    caption: "Roars and sweeps a firestorm!",
    seconds: 4.4,
    anchors: { mouth: [0.06, 0.8, 0.42] },
    clips: [
      { clip: /^Fly$/, from: 0.3, to: 0.9, loop: true },
      { clip: /^Roar$/, from: 0.9, to: 2.8 },
      { clip: /^Fly$/, from: 2.8, to: 3.9, loop: true },
    ],
    keys: [
      [0.45, { y: 0.18, zoom: 1.35, flutter: 0.8 }], // rise
      [0.95, { rx: -0.3, y: 0.24, sy: 1.06 }], // rear back, chest swells
      [1.25, { rx: 0.14, sy: 1, shake: 0.5, ry: -0.55 }], // lunge
      [2.45, { ry: 0.55, rx: 0.1, shake: 0.35 }], // sweep the flames across
      [2.75, { ry: 0, rx: 0, shake: 0 }],
      [3.2, { y: 0.3, rx: -0.15, s: 1.06 }], // triumphant pose
      [3.9, { y: 0, rx: 0, s: 1, flutter: 0, zoom: 1 }],
    ],
    bursts: [
      { fx: "embers", at: 0.6, for: 0.65, from: "mouth", amount: 0.8 },
      { fx: "fire", at: 1.2, for: 1.45, from: "mouth", dir: [0, -0.2, 1], amount: 1.3 },
      { fx: "shockwave", at: 1.2, from: "mouth" },
      { fx: "embers", at: 2.6, for: 1.4, from: "center", amount: 1.2 },
      { fx: "fireball", at: 3.2, from: "center", amount: 0.7 },
    ],
  },
  hero_phoenix: {
    caption: "Burns to ash, is reborn and soars off in flames!",
    seconds: 6.0,
    anchors: { tail: [0, 0.3, -0.25] },
    clips: [
      { clip: /^Fly$/, from: 0.3, to: 1.7, loop: true },
      { clip: /^Roar$/, from: 3.2, to: 4.0 },
      { clip: /^Fly$/, from: 4.0, to: 5.7, loop: true },
    ],
    keys: [
      [0.5, { y: 0.15, zoom: 1.3, flutter: 0.6 }], // rise on a column of fire
      [1.2, { y: 0.22, s: 1.05, rx: -0.1 }], // engulfed in flames
      [1.8, { s: 0.55, sy: 0.7, y: 0.08, rx: 0 }], // burning down...
      [2.2, { s: 0.01, sy: 1, y: 0 }], // ...to a pile of ash
      [3.0, { s: 0.01 }], // the ash smoulders
      [3.4, { s: 1.2, y: 0.15 }], // reborn from the ash, bigger
      [3.7, { s: 1 }],
      [4.3, { y: 0.9, x: 0.45, s: 0.6, ry: 0.5, rz: -0.3, zoom: 1.8, flutter: 1 }], // soars off trailing fire
      [4.9, { y: 0.8, x: -0.45, s: 0.7, ry: -0.5, rz: 0.3 }], // loops across the sky
      [5.5, { y: 0.1, x: 0, s: 1, ry: 0, rz: 0, zoom: 1.1, flutter: 0.4 }], // swoops home
      [5.85, { y: 0, flutter: 0, zoom: 1 }],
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
    anchors: { mouth: [0.05, 0.86, 0.4] },
    clips: [
      { clip: /^Fly$/, from: 0.6, to: 2.1, loop: true },
      { clip: /^Roar$/, from: 2.1, to: 3.0 },
      { clip: /^Fly$/, from: 3.0, to: 3.5, loop: true },
    ],
    keys: [
      [0.35, { sy: 0.85 }], // crouch
      [0.7, { sy: 1.1, y: 0.4, rx: -0.15, zoom: 1.5, flutter: 1 }], // leap
      [1.1, { sy: 1, x: 0.25, rz: -0.4, ry: 0.5, rx: 0 }], // circle the sky
      [1.6, { x: -0.25, rz: 0.4, ry: -0.5, y: 0.5 }],
      [2.0, { x: 0, rz: 0, ry: 0, y: 0.42 }],
      [2.25, { rx: -0.35 }], // throw the head back...
      [2.5, { rx: 0.08, shake: 0.4 }], // ...SCREECH
      [2.9, { rx: 0, shake: 0 }],
      [3.55, { y: 0, sy: 0.82, flutter: 0, zoom: 1 }], // land
      [3.75, { sy: 1.06 }],
      [3.95, { sy: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 0.65, from: "feet" },
      { fx: "feathers", at: 0.9, for: 2.6, from: "above" },
      { fx: "shockwave", at: 2.45, from: "mouth" },
      { fx: "sparkles", at: 2.45, from: "mouth", amount: 0.6 },
      { fx: "dust", at: 3.55, from: "feet", amount: 1.2 },
    ],
  },
  hero_unicorn: {
    caption: "Rears up and casts rainbow magic!",
    seconds: 4.2,
    anchors: { horn: [0, 0.97, 0.34] },
    clips: [
      { clip: /^Rear$/, from: 0.3, to: 1.4 },
      { clip: /^Prance$/, from: 1.55, to: 2.6, loop: true },
    ],
    keys: [
      [0.35, { ry: 1.15 }], // turn side-on...
      [0.75, { rx: -0.5, y: 0.2 }], // ...and rear up on the hind legs
      [1.0, { rx: -0.54 }],
      [1.3, { rx: 0.05, y: 0, shake: 0.4 }], // stomp
      [1.55, { rx: 0, shake: 0, ry: 0 }],
      [1.8, { y: 0.1, ry: 0.35 }], // prance
      [2.05, { y: 0 }],
      [2.3, { y: 0.1, ry: -0.35 }],
      [2.55, { y: 0, ry: 0 }],
      [2.7, { rx: -0.12, s: 1.05 }], // proud horn glow
      [3.6, { rx: 0, s: 1 }],
    ],
    bursts: [
      { fx: "dust", at: 1.3, from: "feet" },
      { fx: "shockwave", at: 1.3, from: "feet" },
      { fx: "sparkles", at: 2.6, from: "horn" },
      { fx: "rainbow", at: 2.6, for: 1.3, from: "feet" },
      { fx: "magic", at: 2.7, for: 1.0, from: "horn", amount: 0.5 },
    ],
  },
  hero_spirit_stag: {
    caption: "Bows deeply and its antlers bloom!",
    seconds: 4.2,
    anchors: { antlers: [0, 0.92, 0.05] },
    clips: [
      { clip: /^Bow$/, from: 0.3, to: 2.0 },
      { clip: /^Prance$/, from: 3.3, to: 3.9, loop: true },
    ],
    keys: [
      [0.7, { rx: 0.32, z: 0.04 }], // a slow, deep bow
      [1.3, { rx: 0.34 }],
      [1.8, { rx: -0.12, z: 0, s: 1.04, y: 0.03 }], // rise proudly
      [2.4, { rx: -0.06 }],
      [3.3, { rx: 0, s: 1, y: 0 }],
      [3.55, { sy: 0.96 }], // hoof tap
      [3.75, { sy: 1 }],
    ],
    bursts: [
      { fx: "leaves", at: 1.75, from: "antlers", amount: 1.2 },
      { fx: "petals", at: 1.8, for: 1.6, from: "antlers" },
      { fx: "rainbow", at: 1.9, for: 1.3, from: "feet", amount: 0.5 },
      { fx: "dust", at: 3.6, from: "feet", amount: 0.5 },
    ],
  },
  hero_kitsune: {
    caption: "Summons dancing foxfire!",
    seconds: 4.4,
    clips: [
      { clip: /^Pounce$/, from: 0, to: 1.1 },
      { clip: /^Roar$/, from: 1.2, to: 2.6 },
    ],
    keys: [
      [0.25, { y: 0.14, x: -0.12, ry: 0.4 }], // playful hops
      [0.5, { y: 0, x: -0.14 }],
      [0.75, { y: 0.14, x: 0.12, ry: -0.4 }],
      [1.0, { y: 0, x: 0.14 }],
      [1.3, { x: 0, ry: 0, rx: -0.12, s: 1.05 }], // call the spirit flames
      [2.4, { rx: -0.08 }],
      [2.6, { s: 0.01 }], // vanish in a puff...
      [3.0, { s: 0.01 }],
      [3.25, { s: 1.12, rx: 0 }], // ...and pop back
      [3.5, { s: 1 }],
    ],
    bursts: [
      { fx: "foxfire", at: 1.25, for: 1.45, from: "center" },
      { fx: "smoke", at: 2.5, from: "center" },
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

  // ---------- KayKit adventurers (shared rig clips) ----------
  hero_knight: {
    caption: "Salutes, then leaps in victory!",
    seconds: 3.6,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Interact$/i, from: 0, to: 1.4 },
      { clip: /^Jump_Full_Short$/i, from: 1.5, to: 2.7 },
    ],
    keys: [[1.4, { zoom: 1.1 }], [2.9, { zoom: 1 }]],
    bursts: [
      { fx: "sparkles", at: 0.6, from: "hand", amount: 0.6 },
      { fx: "dust", at: 2.4, from: "feet", amount: 0.7 },
      { fx: "shockwave", at: 2.4, from: "feet" },
      { fx: "sparkles", at: 2.45, from: "chest" },
    ],
  },
  hero_mage: {
    caption: "Casts a dazzling spell!",
    seconds: 3.8,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Use_Item$/i, from: 0, to: 1.6 },
      { clip: /^Spawn_Air$/i, from: 1.7, to: 3.2 },
    ],
    keys: [[1.6, { zoom: 1.3 }], [2.1, { y: 0.04 }], [3.2, { y: 0, zoom: 1 }]],
    bursts: [
      { fx: "magic", at: 0.3, for: 1.4, from: "hand" },
      { fx: "shockwave", at: 1.6, from: "feet" },
      { fx: "magic", at: 1.7, for: 1.2, from: "feet", amount: 1.2 },
      { fx: "sparkles", at: 2.2, from: "above", amount: 0.8 },
    ],
  },
  hero_rogue: {
    caption: "Vanishes in smoke and strikes!",
    seconds: 3.6,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Spawn_Air$/i, from: 1.0, to: 2.1 },
      { clip: /^Throw$/i, from: 2.2, to: 3.3 },
    ],
    keys: [
      [0.35, { s: 1 }],
      [0.55, { s: 0.01 }], // poof
      [0.95, { s: 0.01, x: 0 }],
      [1.15, { s: 1 }], // back again
    ],
    bursts: [
      { fx: "smoke", at: 0.35, from: "center", amount: 1.2 },
      { fx: "smoke", at: 0.95, from: "center", amount: 0.7 },
      { fx: "arrow", at: 2.65, from: "hand", dir: [0.25, 0.1, 1] },
      { fx: "sparkles", at: 2.9, from: "hand", amount: 0.4 },
    ],
  },
  hero_barbarian: {
    caption: "Leaps up and slams the ground!",
    seconds: 3.4,
    anchors: KAYKIT_ANCHORS,
    clips: [{ clip: /^Jump_Full_Long$/i, from: 0.1, to: 2.0 }, { clip: /^Interact$/i, from: 2.1, to: 3.3 }],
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
    ],
  },
  hero_ranger: {
    caption: "Looses a lucky golden arrow!",
    seconds: 3.4,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Throw$/i, from: 0.1, to: 1.5 },
      { clip: /^Jump_Full_Short$/i, from: 1.8, to: 3.0 },
    ],
    keys: [[0.2, { ry: -0.5 }], [1.4, { ry: -0.5 }], [1.8, { ry: 0 }]],
    bursts: [
      { fx: "arrow", at: 0.85, from: "hand", dir: [0, 0.15, 1] },
      { fx: "leaves", at: 0.9, from: "hand", amount: 0.6 },
      { fx: "sparkles", at: 2.3, from: "chest", amount: 0.8 },
      { fx: "dust", at: 2.7, from: "feet", amount: 0.6 },
    ],
  },

  // ---------- KayKit skeletons ----------
  hero_skeleton_minion: {
    caption: "Claws its way out of the ground!",
    seconds: 3.4,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Spawn_Ground$/i, from: 0, to: 1.8 },
      { clip: /^Jump_Full_Short$/i, from: 2.0, to: 3.2 },
    ],
    keys: [[0, { y: -0.35 }], [1.2, { y: 0 }]],
    bursts: [
      { fx: "dust", at: 0, for: 1.2, from: "feet", amount: 0.8 },
      { fx: "bones", at: 0.2, for: 0.8, from: "feet", amount: 0.5 },
      { fx: "wisps", at: 1.2, for: 1.0, from: "feet", amount: 0.6 },
      { fx: "dust", at: 2.9, from: "feet", amount: 0.5 },
    ],
  },
  hero_skeleton_knight: {
    caption: "Falls to pieces, then rebuilds itself!",
    seconds: 4.0,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Death_A$/i, from: 0, to: 1.4 },
      { clip: /^Spawn_Ground$/i, from: 1.8, to: 3.6 },
    ],
    keys: [],
    bursts: [
      { fx: "bones", at: 0.9, from: "center", amount: 1.4 },
      { fx: "dust", at: 1.0, from: "feet" },
      { fx: "wisps", at: 1.6, for: 1.4, from: "feet" },
      { fx: "sparkles", at: 3.3, from: "chest", amount: 0.6 },
    ],
  },
  hero_skeleton_mage: {
    caption: "Conjures a swirl of ghostly wisps!",
    seconds: 3.8,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Use_Item$/i, from: 0, to: 1.6 },
      { clip: /^Interact$/i, from: 1.8, to: 3.3 },
    ],
    keys: [[0.6, { y: 0.05, zoom: 1.1 }], [2.6, { y: 0.05 }], [3.3, { y: 0, zoom: 1 }]],
    bursts: [
      { fx: "wisps", at: 0.3, for: 2.4, from: "feet", amount: 1.3 },
      { fx: "magic", at: 0.5, for: 1.0, from: "hand", amount: 0.6 },
      { fx: "shockwave", at: 1.5, from: "feet" },
    ],
  },
  hero_skeleton_rogue: {
    caption: "Melts into shadow and drops in!",
    seconds: 3.6,
    anchors: KAYKIT_ANCHORS,
    clips: [
      { clip: /^Spawn_Air$/i, from: 1.0, to: 2.4 },
      { clip: /^Throw$/i, from: 2.5, to: 3.5 },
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
      { fx: "arrow", at: 2.95, from: "hand", dir: [0.25, 0.05, 1] },
    ],
  },
};

/** The neutral pose: what every channel returns to. */
export const REST_POSE: Required<ShowPose> = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sy: 1, zoom: 1, flutter: 0, shake: 0 };
const CHANNELS = Object.keys(REST_POSE) as (keyof ShowPose)[];

export function heroShowcase(heroId: string): HeroShowcase | undefined {
  return HERO_SHOWCASES[heroId];
}

/** Gentle ease in & out. */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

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
