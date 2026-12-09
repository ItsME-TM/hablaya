/**
 * 3D hero models (the "hero" slot in src/lib/avatar.ts). Free CC0 models live in public/models/heroes/
 * under the names below (see README -> "3D heroes").
 * A hero whose file is missing shows "Coming soon" in the wardrobe and the 2D portrait everywhere else.
 */
export type HeroModel = {
  /** Cosmetic item id (hero_*). */
  id: string;
  /** Served path of the model. */
  file: string;
  emoji: string;
  blurb: string;
  /** Where the model comes from, and the file to copy (renamed to `file`). */
  source: string;
  /** Background colours for the hero's card. */
  colors: [string, string];
  /** True for non-humanoid beasts/constructs that don't hold hand gear or wear human hats/wings. */
  creature?: boolean;
  /** True for winged flyers that gently hover when static. */
  hover?: boolean;
  /** Body movement for single-mesh models with no skeleton (see CreatureFlex). */
  flex?: CreatureFlex;
};

/**
 * Procedural body movement for creatures that ship as one rigid mesh (no bones, no clips): the vertex shader bends
 * regions of the mesh so wings flap, heads nod and look around, and tails sway (src/components/creatureFlex.ts).
 * Regions are picked by position in the model's box: nx and nz run -1..1 across its width / depth (+z faces the
 * camera), ny runs 0..1 up its height.
 */
export type CreatureFlex = {
  /** Wings (or a fan of tails): everything beyond |nx| = start bends up and down around a pivot at height pivotY. */
  wings?: { start: number; full: number; minY: number; pivotY: number; lift: number; speed: number };
  /** Head: above ny = minY (fully at fullY), within |nx| < maxX and in front of nz = minZ; nods and looks around. */
  head?: { minY: number; fullY: number; maxX: number; minZ: number; nod: number; turn: number };
  /** Tail: behind nz = start (fully at end), swaying side to side in a wave. */
  tail?: { start: number; end: number; sway: number; speed: number };
};

/** Folder the models are served from. */
export const HERO_FOLDER = "/models/heroes";
/**
 * Shared animations for models that ship without their own: the KayKit "Rig_Medium" clips (Idle, Interact, Jump...)
 * that all KayKit characters use. Applied by bone name, so they only work for models with the same rig.
 */
export const SHARED_ANIMATION_FILES = [`${HERO_FOLDER}/animations.glb`, `${HERO_FOLDER}/animations-movement.glb`];

export const HERO_MODELS: HeroModel[] = [
  {
    id: "hero_knight",
    file: `${HERO_FOLDER}/knight.glb`,
    emoji: "🛡️",
    blurb: "Brave, shiny and always first in line.",
    source: "KayKit Adventurers · Knight.glb",
    colors: ["#9fb7d9", "#4f6b94"],
  },
  {
    id: "hero_mage",
    file: `${HERO_FOLDER}/mage.glb`,
    emoji: "🧙",
    blurb: "Pointy hat, big spells, bigger vocabulary.",
    source: "KayKit Adventurers · Mage.glb",
    colors: ["#c7b6ff", "#6d55d8"],
  },
  {
    id: "hero_rogue",
    file: `${HERO_FOLDER}/rogue.glb`,
    emoji: "🗡️",
    blurb: "Quick, quiet and sneaky with verbs.",
    source: "KayKit Adventurers · Rogue.glb",
    colors: ["#b5e3c8", "#2f8a5e"],
  },
  {
    id: "hero_barbarian",
    file: `${HERO_FOLDER}/barbarian.glb`,
    emoji: "🪓",
    blurb: "Smashes through irregular verbs.",
    source: "KayKit Adventurers · Barbarian.glb",
    colors: ["#ffc9a8", "#c2562f"],
  },
  {
    id: "hero_ranger",
    file: `${HERO_FOLDER}/ranger.glb`,
    emoji: "🏹",
    blurb: "Quiver strapped, eyes sharp, never misses an accent.",
    source: "KayKit Adventurers · Ranger.glb",
    colors: ["#cfe0a6", "#5b7a2a"],
  },
  {
    id: "hero_skeleton_minion",
    file: `${HERO_FOLDER}/skeleton-minion.glb`,
    emoji: "🦴",
    blurb: "Rattling squire with boundless enthusiasm.",
    source: "KayKit Skeletons · Skeleton_Minion.glb",
    colors: ["#e8e2d5", "#8a7f6d"],
  },
  {
    id: "hero_skeleton_knight",
    file: `${HERO_FOLDER}/skeleton-knight.glb`,
    emoji: "💀",
    blurb: "Spooky, but very polite: por favor.",
    source: "KayKit Skeletons · Skeleton_Warrior.glb",
    colors: ["#dfe3ea", "#6b7385"],
  },
  {
    id: "hero_skeleton_mage",
    file: `${HERO_FOLDER}/skeleton-mage.glb`,
    emoji: "🔮",
    blurb: "Casts the subjunctive. Nobody knows how.",
    source: "KayKit Skeletons · Skeleton_Mage.glb",
    colors: ["#d9c8ff", "#4b3a8f"],
  },
  {
    id: "hero_skeleton_rogue",
    file: `${HERO_FOLDER}/skeleton-rogue.glb`,
    emoji: "🥷",
    blurb: "Hooded shadow bones. Silent on every syllable.",
    source: "KayKit Skeletons · Skeleton_Rogue.glb",
    colors: ["#e5c1cd", "#6b2f45"],
  },
  {
    id: "hero_fox",
    file: `${HERO_FOLDER}/fox.glb`,
    emoji: "🦊",
    blurb: "Clever woodland runner who never forgets a phrase.",
    source: "Quaternius Ultimate Animated Animals · Fox.glb",
    colors: ["#ffd1a3", "#b8551f"],
    creature: true,
  },
  {
    id: "hero_trex",
    file: `${HERO_FOLDER}/trex.glb`,
    emoji: "🦖",
    blurb: "Tiny arms, mighty roar, huge vocabulary.",
    source: "Quaternius Dinosaurs · Trex.glb",
    colors: ["#c8e6b5", "#3d6b38"],
    creature: true,
  },
  {
    id: "hero_mech",
    file: `${HERO_FOLDER}/mech.glb`,
    emoji: "🤖",
    blurb: "Friendly clockwork companion. Speaks fluent Spanish.",
    source: "Quaternius Mech Pack · George.glb",
    colors: ["#c5e5d8", "#3b6e5c"],
    creature: true,
  },
  {
    id: "hero_unicorn",
    file: `${HERO_FOLDER}/unicorn.glb`,
    emoji: "🦄",
    blurb: "Crystal-maned legend of pure pronunciation.",
    source: "Grab3D CC0 · low-poly-unicorn.glb",
    colors: ["#f1e8ff", "#8a72d6"],
    flex: { head: { minY: 0.68, fullY: 0.8, maxX: 1, minZ: 0, nod: 0.12, turn: 0.18 }, tail: { start: -0.45, end: -0.9, sway: 0.35, speed: 2.2 } },
    creature: true,
  },
  {
    id: "hero_spirit_stag",
    file: `${HERO_FOLDER}/spirit-stag.glb`,
    emoji: "🦌",
    blurb: "Forest guardian with blooming antlers.",
    source: "Grab3D CC0 · spirit-stag",
    colors: ["#f5d0a9", "#6e8b3d"],
    flex: { head: { minY: 0.6, fullY: 0.72, maxX: 1, minZ: -0.3, nod: 0.08, turn: 0.15 }, tail: { start: -0.7, end: -1, sway: 0.25, speed: 3 } },
    creature: true,
  },
  {
    id: "hero_kitsune",
    file: `${HERO_FOLDER}/kitsune.glb`,
    emoji: "✨",
    blurb: "Nine-tailed spirit fox blessed with fiery luck.",
    source: "Grab3D CC0 · kitsune-fox",
    colors: ["#ffe6ea", "#c9384a"],
    flex: { wings: { start: 0.3, full: 0.95, minY: 0.15, pivotY: 0.35, lift: 0.1, speed: 1.4 }, head: { minY: 0.55, fullY: 0.7, maxX: 0.28, minZ: -0.2, nod: 0.08, turn: 0.2 } },
    creature: true,
  },
  {
    id: "hero_griffin",
    file: `${HERO_FOLDER}/griffin.glb`,
    emoji: "🦅",
    blurb: "Golden-winged sky guardian with sharp eyes.",
    source: "Grab3D CC0 · griffin",
    colors: ["#ffe3a8", "#a86b24"],
    flex: { wings: { start: 0.3, full: 0.75, minY: 0.45, pivotY: 0.65, lift: 0.18, speed: 2 }, head: { minY: 0.74, fullY: 0.84, maxX: 0.25, minZ: -0.2, nod: 0.1, turn: 0.2 }, tail: { start: -0.5, end: -1, sway: 0.3, speed: 2.5 } },
    creature: true,
  },
  {
    id: "hero_fire_dragon",
    file: `${HERO_FOLDER}/fire-dragon.glb`,
    emoji: "🔥",
    blurb: "Crimson winged wyrm forged in volcano heat.",
    source: "Grab3D CC0 · low-poly-dragon.glb",
    colors: ["#ffb3a1", "#b02a20"],
    flex: { wings: { start: 0.22, full: 0.6, minY: 0.5, pivotY: 0.7, lift: 0.2, speed: 1.6 }, head: { minY: 0.7, fullY: 0.8, maxX: 0.3, minZ: -0.1, nod: 0.1, turn: 0.2 }, tail: { start: -0.4, end: -1, sway: 0.3, speed: 2 } },
    creature: true,
    hover: true,
  },
  {
    id: "hero_dragon",
    file: `${HERO_FOLDER}/dragon.glb`,
    emoji: "🐉",
    blurb: "An adorable baby dragon. Breathes fire, learns Spanish.",
    source: "Grab3D CC0 · cartoon-dragon",
    colors: ["#b8f2e6", "#2c8c82"],
    flex: { wings: { start: 0.45, full: 0.8, minY: 0.42, pivotY: 0.58, lift: 0.28, speed: 2.4 }, head: { minY: 0.6, fullY: 0.72, maxX: 0.5, minZ: -1, nod: 0.07, turn: 0.15 } },
    creature: true,
  },
  {
    id: "hero_phoenix",
    file: `${HERO_FOLDER}/phoenix.glb`,
    emoji: "🐦‍🔥",
    blurb: "Rises from every mistake in blazing golden fire.",
    source: "Grab3D CC0 · phoenix",
    colors: ["#ffd68a", "#d93d1c"],
    flex: { wings: { start: 0.3, full: 0.7, minY: 0.35, pivotY: 0.62, lift: 0.22, speed: 2.2 }, head: { minY: 0.8, fullY: 0.88, maxX: 0.22, minZ: -0.3, nod: 0.1, turn: 0.22 }, tail: { start: -0.3, end: -1, sway: 0.3, speed: 2.4 } },
    creature: true,
    hover: true,
  },
];

export function heroModel(id: string): HeroModel | undefined {
  return HERO_MODELS.find((hero) => hero.id === id);
}

/** Pre-rendered head-and-shoulders picture of each hero (for small avatars in lists). */
export function heroPortrait(id: string): string {
  return `/models/portraits/${id}.png`;
}

// ---------- Customization ----------

/** Folder of the accessory models (KayKit / Quaternius / crafted .glb). */
export const GEAR_FOLDER = "/models/gear";

export type GearSpec = {
  file: string | null;
  emoji: string;
  /** Local position offset inside the target bone. */
  pos?: [number, number, number];
  /** Local XYZ Euler rotation (radians) to align the item naturally with the hand / chest bone. */
  rot?: [number, number, number];
  /** Uniform scale override when a source pack uses a larger/smaller unit scale. */
  scale?: number;
};

const SHIELD_LEFT: Pick<GearSpec, "pos" | "rot" | "scale"> = { pos: [0, 0.02, 0.14], rot: [0, 0, -Math.PI / 2], scale: 0.92 };

/**
 * Gear & back-piece id -> model file, emoji, and bone alignment transform.
 *
 * Bone coordinate systems during KayKit Idle_A:
 * - handslot.r: +X = DOWN, +Y = FORWARD, +Z = OUTWARD (right)
 * - handslot.l: +X = UP,   +Y = FORWARD, +Z = OUTWARD (left)
 * - chest:      +X = LEFT, +Y = UP,      +Z = FORWARD
 */
export const GEAR: Record<string, GearSpec> = {
  // Right hand (gearRight) — on handslot.r, +X is DOWN and -X is UP; Rz(+theta) sends +Y toward -X (UP)
  right_none: { file: null, emoji: "✋" },
  right_sword: { file: `${GEAR_FOLDER}/sword.glb`, emoji: "🗡️", rot: [0, 0, 0.4] },
  right_wand: { file: `${GEAR_FOLDER}/wand.glb`, emoji: "🪄", rot: [0, 0, 0.35] },
  right_dagger: { file: `${GEAR_FOLDER}/dagger.glb`, emoji: "🔪", rot: [0, 0, 0.2] },
  right_axe: { file: `${GEAR_FOLDER}/axe.glb`, emoji: "🪓", pos: [0, 0.03, 0.02], rot: [0, 0, 0.2] },
  right_torch: { file: `${GEAR_FOLDER}/torch.glb`, emoji: "🔥", pos: [-0.04, 0.06, 0.03], rot: [0, 0, 1.15], scale: 0.85 },
  right_mug: { file: `${GEAR_FOLDER}/mug.glb`, emoji: "☕", pos: [-0.02, 0.05, 0.02], rot: [0, 0, Math.PI / 2], scale: 0.9 },
  right_skeleton_axe: { file: `${GEAR_FOLDER}/skeleton-axe.glb`, emoji: "🪓", pos: [0, 0.04, 0.02], rot: [0, 0, 0.25] },
  right_staff: { file: `${GEAR_FOLDER}/staff.glb`, emoji: "🦯", pos: [-0.08, 0.06, 0.02], rot: [0, 0, 0.95] },
  right_bone_blade: { file: `${GEAR_FOLDER}/bone-blade.glb`, emoji: "🦴", rot: [0, 0, 0.35] },
  right_crossbow: { file: `${GEAR_FOLDER}/crossbow.glb`, emoji: "🏹", pos: [0, 0.08, 0.02], rot: [-Math.PI / 2, 0, Math.PI / 2], scale: 0.92 },
  right_hammer: { file: `${GEAR_FOLDER}/hammer.glb`, emoji: "🔨", pos: [-0.04, 0.08, 0.02], rot: [0, 0, 0.4], scale: 0.72 },
  right_chalice: { file: `${GEAR_FOLDER}/chalice.glb`, emoji: "🏆", pos: [-0.02, 0.04, 0.02], rot: [0, 0, Math.PI / 2], scale: 0.65 },
  right_great_sword: { file: `${GEAR_FOLDER}/great-sword.glb`, emoji: "⚔️", pos: [-0.04, 0.08, 0.03], rot: [0, 0, 0.65], scale: 0.88 },
  right_golden_sword: { file: `${GEAR_FOLDER}/golden-sword.glb`, emoji: "✨", pos: [-0.02, 0.06, 0.04], rot: [0, 0, 0.9], scale: 0.8 },
  right_great_axe: { file: `${GEAR_FOLDER}/great-axe.glb`, emoji: "🪓", pos: [-0.04, 0.08, 0.02], rot: [0, 0, 0.35], scale: 0.9 },
  right_skull_staff: { file: `${GEAR_FOLDER}/skull-staff.glb`, emoji: "💀", pos: [-0.08, 0.06, 0.02], rot: [0, 0, 0.95], scale: 0.92 },
  right_scythe: { file: `${GEAR_FOLDER}/scythe.glb`, emoji: "🌙", pos: [-0.18, 0.14, 0.08], rot: [0, -0.35, 1.32], scale: 0.4 },

  // Left hand (gearLeft)
  left_none: { file: null, emoji: "✋" },
  left_shield_round: { file: `${GEAR_FOLDER}/shield-round.glb`, emoji: "🛡️", ...SHIELD_LEFT },
  left_spellbook: { file: `${GEAR_FOLDER}/spellbook.glb`, emoji: "📕", pos: [0.06, 0.06, 0.14], rot: [-Math.PI / 2, 0, -Math.PI / 2], scale: 0.9 },
  left_shield_square: { file: `${GEAR_FOLDER}/shield-square.glb`, emoji: "🛡️", ...SHIELD_LEFT },
  left_potion: { file: `${GEAR_FOLDER}/potion.glb`, emoji: "🧪", pos: [0.04, 0.06, 0.07], rot: [0, 0, -Math.PI / 2], scale: 0.78 },
  left_book_open: { file: `${GEAR_FOLDER}/spellbook-open.glb`, emoji: "📖", pos: [0.1, 0.16, 0.16], rot: [-1.118, 0.643, -2.029], scale: 0.9 },
  left_smokebomb: { file: `${GEAR_FOLDER}/smokebomb.glb`, emoji: "💣", pos: [0.02, 0.05, 0.07], rot: [0, 0, -Math.PI / 2], scale: 0.9 },
  left_lantern: { file: `${GEAR_FOLDER}/lantern.glb`, emoji: "🏮", pos: [0.18, 0.08, 0.1], rot: [0, 0, -Math.PI / 2], scale: 0.45 },
  left_bow: { file: `${GEAR_FOLDER}/bow.glb`, emoji: "🏹", pos: [0.06, 0.12, 0.12], rot: [Math.PI / 2, Math.PI / 2, 0], scale: 0.85 },
  left_shield_viking: { file: `${GEAR_FOLDER}/shield-viking.glb`, emoji: "🛡️", ...SHIELD_LEFT },
  left_shield_spikes: { file: `${GEAR_FOLDER}/shield-spikes.glb`, emoji: "🦔", ...SHIELD_LEFT },
  left_shield_skull: { file: `${GEAR_FOLDER}/shield-skull.glb`, emoji: "🎯", pos: [0, 0.02, 0.12], rot: [0, 0, -Math.PI / 2], scale: 0.92 },
  left_crystal: { file: `${GEAR_FOLDER}/crystal.glb`, emoji: "💎", pos: [0.04, 0.06, 0.08], rot: [0, 0, -Math.PI / 2], scale: 0.72 },
  left_shield_royal: { file: `${GEAR_FOLDER}/shield-royal.glb`, emoji: "👑", ...SHIELD_LEFT },
  left_bone_shield: { file: `${GEAR_FOLDER}/bone-shield.glb`, emoji: "🦴", ...SHIELD_LEFT },
  left_golden_bow: { file: `${GEAR_FOLDER}/golden-bow.glb`, emoji: "🏹", pos: [0.18, 0.14, 0.12], rot: [-Math.PI, 0, -Math.PI / 2], scale: 0.72 },

  // Back & wings (back — attached to chest bone)
  back_none: { file: null, emoji: "🚫" },
  back_quiver: { file: `${GEAR_FOLDER}/quiver.glb`, emoji: "🏹", pos: [0.08, 0.08, -0.52], rot: [0, 0, -0.35], scale: 0.96 },
  back_backpack: { file: `${GEAR_FOLDER}/backpack.glb`, emoji: "🎒", pos: [0, 0.0, -0.48], rot: [0, Math.PI, 0], scale: 0.62 },
  back_halo: { file: `${GEAR_FOLDER}/halo.glb`, emoji: "😇", pos: [0, 0.56, 0] },
  back_angel_wings: { file: `${GEAR_FOLDER}/angel-wings.glb`, emoji: "🪽", pos: [0, 0.12, -0.3], scale: 1.05 },
  back_dragon_wings: { file: `${GEAR_FOLDER}/dragon-wings.glb`, emoji: "🦇", pos: [0, 0.14, -0.3], scale: 1.05 },
  back_phoenix_wings: { file: `${GEAR_FOLDER}/phoenix-wings.glb`, emoji: "🔥", pos: [0, 0.14, -0.3], scale: 1.05 },
};

/** Attachment bones in the KayKit Rig_Medium skeleton (three.js drops the "." from "handslot.r"). */
export const HAND_BONES = {
  gearRight: ["handslotr", "handslot.r"],
  gearLeft: ["handslotl", "handslot.l"],
  back: ["chest"],
} as const;

/**
 * Colour themes: the colourful parts take `hue` (degrees) with `strength` 0-1, then `saturation` and `brightness`
 * multiply everything tinted. `cycle` = degrees per second for the animated rainbow. `swatch` colours the card.
 */
export type Tint = { hue: number; strength: number; saturation: number; brightness: number; cycle?: number; swatch: string };
export const TINTS: Record<string, Tint> = {
  tint_none: { hue: 0, strength: 0, saturation: 1, brightness: 1, swatch: "conic-gradient(#c0392b, #7f8c8d, #2c3e50, #c0392b)" },
  tint_ocean: { hue: 205, strength: 1, saturation: 1.1, brightness: 1, swatch: "linear-gradient(135deg, #5ec8ff, #1f6fb5)" },
  tint_forest: { hue: 120, strength: 1, saturation: 1, brightness: 0.95, swatch: "linear-gradient(135deg, #8fd14f, #2f7a3a)" },
  tint_sunset: { hue: 28, strength: 1, saturation: 1.2, brightness: 1.05, swatch: "linear-gradient(135deg, #ffd36b, #ff6a2e)" },
  tint_violet: { hue: 270, strength: 1, saturation: 1.1, brightness: 1, swatch: "linear-gradient(135deg, #c7b6ff, #6d55d8)" },
  tint_rose: { hue: 330, strength: 1, saturation: 1.15, brightness: 1.1, swatch: "linear-gradient(135deg, #ffc4dd, #e2508f)" },
  tint_midnight: { hue: 228, strength: 1, saturation: 0.9, brightness: 0.55, swatch: "linear-gradient(135deg, #3b4a8a, #0d1230)" },
  tint_gold: { hue: 46, strength: 1, saturation: 1.3, brightness: 1.12, swatch: "linear-gradient(135deg, #fff1a8, #d99b1e)" },
  tint_emerald: { hue: 158, strength: 1, saturation: 1.2, brightness: 1.02, swatch: "linear-gradient(135deg, #7ef2c2, #0f7d58)" },
  tint_crimson: { hue: 356, strength: 1, saturation: 1.25, brightness: 0.95, swatch: "linear-gradient(135deg, #ff7a7a, #9e1522)" },
  tint_ember: { hue: 16, strength: 1, saturation: 1.35, brightness: 1.08, swatch: "linear-gradient(135deg, #ffe066, #ff4500)" },
  tint_ice: { hue: 195, strength: 1, saturation: 0.4, brightness: 1.4, swatch: "linear-gradient(135deg, #ffffff, #9fdcff)" },
  tint_shadow: { hue: 0, strength: 0, saturation: 0, brightness: 0.45, swatch: "linear-gradient(135deg, #6b6b6b, #111111)" },
  tint_rainbow: {
    hue: 0,
    strength: 1,
    saturation: 1.3,
    brightness: 1.05,
    cycle: 90,
    swatch: "conic-gradient(#ff5e5e, #ffb35e, #ffe95e, #6ee07a, #5ec8ff, #8a6bff, #ff5ed2, #ff5e5e)",
  },
};

/** Mesh names: hats / helmets (hidden with "No hat"), capes (hidden with "No cape"), and parts never tinted (skin). */
export const HEADGEAR_MESH = /helmet|_hat|_hood|bearhat/i;
export const CAPE_MESH = /cape|cloak/i;
export const UNTINTED_MESH = /_head$|_arm|_leg|_eyes|_jaw|_skull/i;

/** Non-humanoid creatures and constructs without KayKit hand / chest gear slots. */
export const HEROES_WITHOUT_GEAR = new Set(HERO_MODELS.filter((h) => h.creature).map((h) => h.id));
