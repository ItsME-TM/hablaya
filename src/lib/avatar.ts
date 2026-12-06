/**
 * Learner avatars: a 3D hero or creature plus its gear, wings/back piece, colours and parts, and the frame /
 * background / effect around it. Pure, used by server and browser.
 *
 * Prices and badge unlocks MIRROR the `cosmetic_items` seed in supabase/migrations/0011_more_heroes_creatures.sql
 * (the newest full catalog), which is the real source of truth (buy_cosmetic / save_avatar check there).
 * tests/avatar.test.ts keeps them in step. 3D files: src/data/heroes.ts.
 */

export type AvatarSlot = "hero" | "gearRight" | "gearLeft" | "back" | "tint" | "headgear" | "cape" | "effect" | "frame" | "bg";
export type Rarity = "free" | "common" | "rare" | "epic" | "legendary" | "badge";

export type CosmeticItem = {
  id: string;
  slot: AvatarSlot;
  title: string;
  rarity: Rarity;
  /** Gems; 0 = free (or unlocked by `badge`). */
  price: number;
  /** Badge that unlocks this piece for free (see src/lib/badges.ts). */
  badge?: string;
};

export type AvatarLook = Record<AvatarSlot, string>;

export type SlotTab = { slot: AvatarSlot; label: string; emoji: string };

/** Wardrobe tabs: a group row (Hero / Gear / Style / Fun) and, inside each, one tab per slot. */
export const SLOT_GROUPS: { id: string; label: string; emoji: string; tabs: SlotTab[] }[] = [
  {
    id: "hero",
    label: "Hero",
    emoji: "🛡️",
    tabs: [{ slot: "hero", label: "3D heroes & creatures", emoji: "🐉" }],
  },
  {
    id: "gear",
    label: "Gear",
    emoji: "⚔️",
    tabs: [
      { slot: "gearRight", label: "Right hand", emoji: "🗡️" },
      { slot: "gearLeft", label: "Left hand", emoji: "🛡️" },
      { slot: "back", label: "Back & wings", emoji: "🪽" },
    ],
  },
  {
    id: "style",
    label: "Style",
    emoji: "🎨",
    tabs: [
      { slot: "tint", label: "Colours", emoji: "🎨" },
      { slot: "headgear", label: "Hat & helmet", emoji: "⛑️" },
      { slot: "cape", label: "Cape", emoji: "🧣" },
    ],
  },
  {
    id: "fun",
    label: "Fun",
    emoji: "✨",
    tabs: [
      { slot: "effect", label: "Effects", emoji: "✨" },
      { slot: "frame", label: "Frames", emoji: "⭕" },
      { slot: "bg", label: "Backgrounds", emoji: "🌄" },
    ],
  },
];

/** Every slot tab, flat, in wardrobe order. */
export const SLOT_TABS: SlotTab[] = SLOT_GROUPS.flatMap((group) => group.tabs);

const free = (id: string, slot: AvatarSlot, title: string): CosmeticItem => ({ id, slot, title, rarity: "free", price: 0 });
const paid = (id: string, slot: AvatarSlot, title: string, rarity: Exclude<Rarity, "free" | "badge">, price: number): CosmeticItem => ({
  id,
  slot,
  title,
  rarity,
  price,
});
const unlock = (id: string, slot: AvatarSlot, title: string, badge: string): CosmeticItem => ({ id, slot, title, rarity: "badge", price: 0, badge });

export const COSMETICS: CosmeticItem[] = [
  // 3D heroes & mythical creatures (files listed in src/data/heroes.ts)
  free("hero_knight", "hero", "Knight"),
  free("hero_mage", "hero", "Mage"),
  paid("hero_skeleton_minion", "hero", "Skeleton squire", "common", 250),
  paid("hero_rogue", "hero", "Rogue", "common", 300),
  paid("hero_fox", "hero", "Red fox", "common", 400),
  paid("hero_barbarian", "hero", "Barbarian", "rare", 600),
  paid("hero_ranger", "hero", "Ranger", "rare", 700),
  paid("hero_trex", "hero", "Dino Rex", "rare", 800),
  paid("hero_mech", "hero", "Mecha bot", "rare", 900),
  paid("hero_skeleton_knight", "hero", "Skeleton knight", "epic", 1000),
  paid("hero_skeleton_mage", "hero", "Skeleton mage", "epic", 1100),
  paid("hero_skeleton_rogue", "hero", "Skeleton rogue", "epic", 1200),
  paid("hero_unicorn", "hero", "Crystal unicorn", "epic", 1300),
  paid("hero_spirit_stag", "hero", "Spirit stag", "epic", 1400),
  paid("hero_kitsune", "hero", "Kitsune fox", "epic", 1600),
  paid("hero_griffin", "hero", "Griffin", "legendary", 1800),
  paid("hero_fire_dragon", "hero", "Crimson dragon", "legendary", 1900),
  paid("hero_dragon", "hero", "Baby dragon", "legendary", 2000),
  paid("hero_phoenix", "hero", "Phoenix", "legendary", 2500),

  // Right hand (weapons & props; model files in src/data/heroes.ts GEAR)
  free("right_none", "gearRight", "Empty hand"),
  free("right_sword", "gearRight", "Sword"),
  free("right_wand", "gearRight", "Magic wand"),
  paid("right_dagger", "gearRight", "Dagger", "common", 120),
  paid("right_torch", "gearRight", "Lit torch", "common", 140),
  paid("right_axe", "gearRight", "Axe", "common", 150),
  paid("right_mug", "gearRight", "Hot chocolate", "rare", 250),
  paid("right_skeleton_axe", "gearRight", "Bone cleaver", "rare", 280),
  paid("right_staff", "gearRight", "Wizard staff", "rare", 300),
  paid("right_bone_blade", "gearRight", "Bone blade", "rare", 320),
  paid("right_crossbow", "gearRight", "Crossbow", "rare", 350),
  paid("right_hammer", "gearRight", "War hammer", "rare", 380),
  paid("right_chalice", "gearRight", "Royal chalice", "epic", 480),
  paid("right_great_sword", "gearRight", "Great sword", "epic", 600),
  paid("right_golden_sword", "gearRight", "Golden sword", "epic", 620),
  paid("right_great_axe", "gearRight", "Great axe", "epic", 650),
  paid("right_skull_staff", "gearRight", "Skull staff", "legendary", 900),
  paid("right_scythe", "gearRight", "Shadow scythe", "legendary", 950),

  // Left hand (shields, books, bows, potions & lanterns)
  free("left_none", "gearLeft", "Empty hand"),
  free("left_shield_round", "gearLeft", "Round shield"),
  free("left_spellbook", "gearLeft", "Spellbook"),
  paid("left_shield_square", "gearLeft", "Square shield", "common", 120),
  paid("left_potion", "gearLeft", "Magic potion", "common", 140),
  unlock("left_book_open", "gearLeft", "Scholar's open book", "lessons_25"),
  paid("left_smokebomb", "gearLeft", "Smoke bomb", "rare", 220),
  paid("left_lantern", "gearLeft", "Glow lantern", "rare", 240),
  paid("left_bow", "gearLeft", "Bow", "rare", 300),
  paid("left_shield_viking", "gearLeft", "Viking shield", "rare", 320),
  paid("left_shield_spikes", "gearLeft", "Spiky shield", "rare", 350),
  paid("left_shield_skull", "gearLeft", "Arrow buckler", "rare", 380),
  paid("left_crystal", "gearLeft", "Arcane crystal", "epic", 520),
  paid("left_shield_royal", "gearLeft", "Royal shield", "epic", 550),
  paid("left_bone_shield", "gearLeft", "Bone shield", "epic", 600),
  paid("left_golden_bow", "gearLeft", "Golden bow", "legendary", 780),

  // Back & wings (attached to chest bone)
  free("back_none", "back", "No back piece"),
  free("back_quiver", "back", "Ranger quiver"),
  paid("back_backpack", "back", "Explorer pack", "common", 150),
  paid("back_halo", "back", "Star halo", "rare", 280),
  paid("back_angel_wings", "back", "Angel wings", "epic", 500),
  paid("back_dragon_wings", "back", "Dragon wings", "epic", 550),
  paid("back_phoenix_wings", "back", "Phoenix wings", "legendary", 850),

  // Colour themes (hue shift on colourful parts; see TINTS in src/data/heroes.ts)
  free("tint_none", "tint", "Original"),
  free("tint_ocean", "tint", "Ocean"),
  free("tint_forest", "tint", "Forest"),
  paid("tint_sunset", "tint", "Sunset", "common", 80),
  paid("tint_violet", "tint", "Violet", "common", 80),
  paid("tint_rose", "tint", "Rose", "rare", 150),
  paid("tint_midnight", "tint", "Midnight", "rare", 150),
  paid("tint_gold", "tint", "Royal gold", "rare", 180),
  paid("tint_emerald", "tint", "Emerald", "rare", 180),
  paid("tint_crimson", "tint", "Crimson", "epic", 280),
  paid("tint_ice", "tint", "Frost", "epic", 300),
  paid("tint_shadow", "tint", "Shadow", "epic", 300),
  paid("tint_ember", "tint", "Phoenix ember", "epic", 320),
  paid("tint_rainbow", "tint", "Rainbow (shifts!)", "legendary", 800),

  // Parts on / off
  free("headgear_on", "headgear", "Hat on"),
  free("headgear_off", "headgear", "No hat"),
  free("cape_on", "cape", "Cape on"),
  free("cape_off", "cape", "No cape"),

  // Frames
  free("frame_none", "frame", "No frame"),
  paid("frame_leaf", "frame", "Leafy", "common", 80),
  paid("frame_gold", "frame", "Gold ring", "rare", 150),
  paid("frame_ice", "frame", "Ice ring", "rare", 150),
  unlock("frame_flame", "frame", "Flame ring", "streak_30"),
  paid("frame_rainbow", "frame", "Rainbow", "epic", 400),
  paid("frame_galaxy", "frame", "Galaxy (spins!)", "legendary", 900),

  // Backgrounds
  free("bg_plain", "bg", "Sky"),
  paid("bg_sunset", "bg", "Sunset", "common", 70),
  paid("bg_mountains", "bg", "Mountains", "common", 90),
  paid("bg_beach", "bg", "Beach", "rare", 130),
  paid("bg_city", "bg", "City nights", "rare", 160),
  paid("bg_fiesta", "bg", "Fiesta", "epic", 300),
  paid("bg_space", "bg", "Outer space", "legendary", 650),

  // Effects: animated auras around the avatar (see src/components/AvatarEffect.tsx)
  free("effect_none", "effect", "No effect"),
  free("effect_light", "effect", "Light rays"),
  free("effect_glow", "effect", "Soft glow"),
  paid("effect_sparkles", "effect", "Sparkles", "common", 80),
  paid("effect_bubbles", "effect", "Bubbles", "common", 90),
  paid("effect_hearts", "effect", "Floating hearts", "common", 100),
  paid("effect_notes", "effect", "Music notes", "rare", 150),
  paid("effect_snow", "effect", "Snowfall", "rare", 160),
  paid("effect_petals", "effect", "Cherry blossoms", "rare", 180),
  paid("effect_confetti", "effect", "Party confetti", "rare", 200),
  unlock("effect_flawless", "effect", "Flawless shine", "perfect"),
  paid("effect_fire", "effect", "Fire aura", "epic", 350),
  paid("effect_thunder", "effect", "Thunderstorm", "epic", 380),
  paid("effect_orbit", "effect", "Orbiting stars", "epic", 400),
  paid("effect_rainbow", "effect", "Rainbow", "epic", 420),
  paid("effect_cosmic", "effect", "Cosmic swirl", "legendary", 800),
  paid("effect_gems", "effect", "Gem rain", "legendary", 900),
];

export const cosmeticById = (id: string) => COSMETICS.find((c) => c.id === id) ?? null;
export const itemsForSlot = (slot: AvatarSlot) => COSMETICS.filter((c) => c.slot === slot);

/** What a new learner wears, and what a missing or unknown piece falls back to. */
export const DEFAULT_LOOK: AvatarLook = {
  hero: "hero_knight",
  gearRight: "right_sword",
  gearLeft: "left_shield_round",
  back: "back_none",
  tint: "tint_none",
  headgear: "headgear_on",
  cape: "cape_on",
  effect: "effect_light",
  frame: "frame_none",
  bg: "bg_plain",
};

const SLOTS = Object.keys(DEFAULT_LOOK) as AvatarSlot[];

/** A look from anywhere (database JSON, old saves): every slot holds a known piece of that slot, else the default. */
export function normalizeLook(raw: unknown): AvatarLook {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const look = { ...DEFAULT_LOOK };
  for (const slot of SLOTS) {
    const value = source[slot];
    if (typeof value !== "string") continue;
    if (cosmeticById(value)?.slot === slot) look[slot] = value;
  }
  return look;
}

/** True when the learner may wear this piece: free, bought, or unlocked by a badge they have. */
export function canWear(item: CosmeticItem, owned: ReadonlySet<string>, badges: ReadonlySet<string>): boolean {
  if (item.badge) return badges.has(item.badge) || owned.has(item.id);
  if (item.price === 0) return true;
  return owned.has(item.id);
}

/** The same look with every piece the learner may not wear swapped for the default (e.g. while trying on). */
export function wearableLook(look: AvatarLook, owned: ReadonlySet<string>, badges: ReadonlySet<string>): AvatarLook {
  const result = { ...look };
  for (const slot of SLOTS) {
    const item = cosmeticById(look[slot]);
    if (!item || !canWear(item, owned, badges)) result[slot] = DEFAULT_LOOK[slot];
  }
  return result;
}

/** Pieces in `look` the learner doesn't own yet (what "Try on" is showing). */
export function lockedPieces(look: AvatarLook, owned: ReadonlySet<string>, badges: ReadonlySet<string>): CosmeticItem[] {
  return SLOTS.map((slot) => cosmeticById(look[slot])).filter((item): item is CosmeticItem => !!item && !canWear(item, owned, badges));
}

export const RARITY_INFO: Record<Rarity, { label: string; color: string }> = {
  free: { label: "Free", color: "var(--color-muted)" },
  common: { label: "Common", color: "var(--color-olive)" },
  rare: { label: "Rare", color: "var(--color-sky)" },
  epic: { label: "Epic", color: "var(--color-lavender)" },
  legendary: { label: "Legendary", color: "var(--color-saffron)" },
  badge: { label: "Badge reward", color: "var(--color-terra)" },
};

/** True when two looks wear the same piece in every slot. */
export function sameLook(a: AvatarLook, b: AvatarLook): boolean {
  return SLOTS.every((slot) => a[slot] === b[slot]);
}

/** A random look from pieces the learner may wear ("Surprise me"). */
export function randomLook(owned: ReadonlySet<string>, badges: ReadonlySet<string>, rand = Math.random): AvatarLook {
  const look = { ...DEFAULT_LOOK };
  for (const slot of SLOTS) {
    const choices = itemsForSlot(slot).filter((item) => canWear(item, owned, badges));
    if (choices.length) look[slot] = choices[Math.floor(rand() * choices.length)].id;
  }
  return look;
}

/** Cards in a wardrobe tab: free pieces first, then badge rewards, then by price. */
export function sortForShelf(items: CosmeticItem[]): CosmeticItem[] {
  const group = (item: CosmeticItem) => (item.rarity === "free" ? 0 : item.badge ? 1 : 2);
  return [...items].sort((a, b) => group(a) - group(b) || a.price - b.price);
}
