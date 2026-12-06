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
