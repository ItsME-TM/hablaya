/**
 * 3D hero models (the "hero" slot in src/lib/avatar.ts). The .glb files are NOT in the repo: they come from free
 * CC0 packs and go in public/models/heroes/ under the names below (see README → "3D heroes").
 * A hero whose file is missing shows "Coming soon" in the wardrobe and the 2D avatar everywhere else.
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
    blurb: "Hood up, eyes sharp, never misses an accent.",
    source: "KayKit Adventurers · Ranger.glb",
    colors: ["#cfe0a6", "#5b7a2a"],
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
    id: "hero_dragon",
    file: `${HERO_FOLDER}/dragon.glb`,
    emoji: "🐉",
    blurb: "A baby dragon. Breathes fire, learns Spanish.",
    source: "Quaternius Ultimate Monsters · Flying/glTF/Dragon.gltf (packed to .glb)",
    colors: ["#ffb3a1", "#c23a2b"],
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

/** Folder of the hand-held accessory models (KayKit packs, packed to .glb). */
export const GEAR_FOLDER = "/models/gear";

/** Gear piece id → model file and an emoji for its wardrobe card. "none" pieces have no file. */
export const GEAR: Record<string, { file: string | null; emoji: string }> = {
  right_none: { file: null, emoji: "✋" },
  right_sword: { file: `${GEAR_FOLDER}/sword.glb`, emoji: "🗡️" },
  right_wand: { file: `${GEAR_FOLDER}/wand.glb`, emoji: "🪄" },
  right_dagger: { file: `${GEAR_FOLDER}/dagger.glb`, emoji: "🔪" },
  right_axe: { file: `${GEAR_FOLDER}/axe.glb`, emoji: "🪓" },
  right_mug: { file: `${GEAR_FOLDER}/mug.glb`, emoji: "☕" },
  right_staff: { file: `${GEAR_FOLDER}/staff.glb`, emoji: "🦯" },
  right_bone_blade: { file: `${GEAR_FOLDER}/bone-blade.glb`, emoji: "🦴" },
  right_crossbow: { file: `${GEAR_FOLDER}/crossbow.glb`, emoji: "🏹" },
  right_great_sword: { file: `${GEAR_FOLDER}/great-sword.glb`, emoji: "⚔️" },
  right_great_axe: { file: `${GEAR_FOLDER}/great-axe.glb`, emoji: "🪓" },
  right_skull_staff: { file: `${GEAR_FOLDER}/skull-staff.glb`, emoji: "💀" },
  left_none: { file: null, emoji: "✋" },
  left_shield_round: { file: `${GEAR_FOLDER}/shield-round.glb`, emoji: "🛡️" },
  left_spellbook: { file: `${GEAR_FOLDER}/spellbook.glb`, emoji: "📕" },
  left_shield_square: { file: `${GEAR_FOLDER}/shield-square.glb`, emoji: "🛡️" },
  left_book_open: { file: `${GEAR_FOLDER}/spellbook-open.glb`, emoji: "📖" },
  left_smokebomb: { file: `${GEAR_FOLDER}/smokebomb.glb`, emoji: "💣" },
  left_bow: { file: `${GEAR_FOLDER}/bow.glb`, emoji: "🏹" },
  left_shield_spikes: { file: `${GEAR_FOLDER}/shield-spikes.glb`, emoji: "🦔" },
  left_shield_royal: { file: `${GEAR_FOLDER}/shield-royal.glb`, emoji: "👑" },
  left_bone_shield: { file: `${GEAR_FOLDER}/bone-shield.glb`, emoji: "🦴" },
};

/** Hand bones the KayKit rig has for held items (three.js drops the "." from "handslot.r"). */
export const HAND_BONES = { gearRight: ["handslotr", "handslot.r"], gearLeft: ["handslotl", "handslot.l"] } as const;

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
export const HEADGEAR_MESH = /helmet|_hat|bearhat/i;
export const CAPE_MESH = /cape|cloak/i;
export const UNTINTED_MESH = /_head$|_arm|_leg|_eyes|_jaw|_skull/i;

/** Heroes with no hands, hat or cape (the dragon): the Gear and part tabs explain that instead. */
export const HEROES_WITHOUT_GEAR = new Set(["hero_dragon"]);
