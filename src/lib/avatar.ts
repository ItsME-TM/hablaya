/**
 * Learner avatars: the slots, the catalog of pieces (free base + costumes bought with gems) and the rules for
 * what a learner may wear. Pure, used by server and browser.
 *
 * Prices and badge unlocks MIRROR the `cosmetic_items` seed in supabase/migrations/0006_avatars.sql and
 * 0007_avatar_more.sql and 0008_avatar_effects.sql (later file wins), which is the real source of truth (buy_cosmetic / save_avatar check there). tests/avatar.test.ts keeps them in step.
 */

export type AvatarSlot =
  | "skin"
  | "faceShape"
  | "eyes"
  | "eyeColor"
  | "brows"
  | "nose"
  | "mouth"
  | "cheeks"
  | "hair"
  | "hairColor"
  | "beard"
  | "outfit"
  | "hat"
  | "face"
  | "frame"
  | "bg"
  | "pet"
  | "effect";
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

/** Wardrobe tabs: a group row (Face / Hair / Style / Fun) and, inside each, one tab per slot. */
export const SLOT_GROUPS: { id: string; label: string; emoji: string; tabs: SlotTab[] }[] = [
  {
    id: "style",
    label: "Style",
    emoji: "👕",
    tabs: [
      { slot: "outfit", label: "Outfits", emoji: "👕" },
      { slot: "hat", label: "Hats", emoji: "🎩" },
      { slot: "face", label: "Glasses & more", emoji: "🕶️" },
    ],
  },
  {
    id: "face",
    label: "Face",
    emoji: "🙂",
    tabs: [
      { slot: "skin", label: "Skin", emoji: "✋" },
      { slot: "faceShape", label: "Face shape", emoji: "🥚" },
      { slot: "eyes", label: "Eyes", emoji: "👀" },
      { slot: "eyeColor", label: "Eye colour", emoji: "🎨" },
      { slot: "brows", label: "Eyebrows", emoji: "〰️" },
      { slot: "nose", label: "Nose", emoji: "👃" },
      { slot: "mouth", label: "Mouth", emoji: "👄" },
      { slot: "cheeks", label: "Cheeks", emoji: "😊" },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    emoji: "💇",
    tabs: [
      { slot: "hair", label: "Hairstyle", emoji: "💇" },
      { slot: "hairColor", label: "Hair colour", emoji: "🎨" },
      { slot: "beard", label: "Facial hair", emoji: "🧔" },
    ],
  },
  {
    id: "fun",
    label: "Fun",
    emoji: "✨",
    tabs: [
      { slot: "effect", label: "Effects", emoji: "✨" },
      { slot: "pet", label: "Pets", emoji: "🐾" },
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
  // Skin tones (free)
  free("skin_porcelain", "skin", "Porcelain"),
  free("skin_peach", "skin", "Peach"),
  free("skin_tan", "skin", "Tan"),
  free("skin_bronze", "skin", "Bronze"),
  free("skin_brown", "skin", "Brown"),
  free("skin_deep", "skin", "Deep"),

  // Face shapes (free)
  free("shape_round", "faceShape", "Round"),
  free("shape_oval", "faceShape", "Oval"),
  free("shape_square", "faceShape", "Square"),
  free("shape_heart", "faceShape", "Heart"),
  free("shape_long", "faceShape", "Long"),

  // Eyes
  free("eyes_dot", "eyes", "Classic"),
  free("eyes_big", "eyes", "Big & bright"),
  free("eyes_happy", "eyes", "Happy"),
  free("eyes_sleepy", "eyes", "Sleepy"),
  free("eyes_lashes", "eyes", "Lashes"),
  free("eyes_wink", "eyes", "Wink"),
  paid("eyes_anime", "eyes", "Anime", "rare", 150),
  paid("eyes_sparkle", "eyes", "Starry", "rare", 180),
  paid("eyes_hearts", "eyes", "Heart eyes", "epic", 240),

  // Eye colours (show on Classic, Big, Lashes, Anime and Starry eyes)
  free("ec_brown", "eyeColor", "Brown"),
  free("ec_hazel", "eyeColor", "Hazel"),
  free("ec_blue", "eyeColor", "Blue"),
  free("ec_green", "eyeColor", "Green"),
  free("ec_gray", "eyeColor", "Grey"),
  paid("ec_violet", "eyeColor", "Violet", "rare", 100),
  paid("ec_gold", "eyeColor", "Gold", "epic", 200),

  // Eyebrows (hair colour)
  free("brows_soft", "brows", "Soft"),
  free("brows_thick", "brows", "Thick"),
  free("brows_arched", "brows", "Arched"),
  free("brows_straight", "brows", "Straight"),
  free("brows_none", "brows", "None"),

  // Noses
  free("nose_button", "nose", "Button"),
  free("nose_round", "nose", "Round"),
  free("nose_pointy", "nose", "Pointy"),
  free("nose_none", "nose", "Minimal"),

  // Mouths
  free("mouth_smile", "mouth", "Smile"),
  free("mouth_grin", "mouth", "Big grin"),
  free("mouth_laugh", "mouth", "Laugh"),
  free("mouth_smirk", "mouth", "Smirk"),
  free("mouth_o", "mouth", "Surprised"),
  free("mouth_tongue", "mouth", "Cheeky"),
  paid("mouth_lipstick", "mouth", "Red lipstick", "common", 60),
  paid("mouth_vampire", "mouth", "Vampire fangs", "rare", 140),

  // Cheeks
  free("cheeks_blush", "cheeks", "Blush"),
  free("cheeks_none", "cheeks", "Clear"),
  free("cheeks_freckles", "cheeks", "Freckles"),
  free("cheeks_mole", "cheeks", "Beauty mark"),
  paid("cheeks_hearts", "cheeks", "Heart stickers", "common", 50),
  paid("cheeks_glitter", "cheeks", "Glitter", "rare", 110),

  // Hair styles (free)
  free("hair_short", "hair", "Short"),
  free("hair_long", "hair", "Long"),
  free("hair_curly", "hair", "Curly"),
  free("hair_bun", "hair", "Bun"),
  free("hair_ponytail", "hair", "Ponytail"),
  free("hair_buzz", "hair", "Buzz cut"),
  free("hair_bob", "hair", "Bob"),
  free("hair_afro", "hair", "Afro"),
  free("hair_braids", "hair", "Braids"),
  free("hair_spiky", "hair", "Spiky"),
  free("hair_bald", "hair", "Bald"),
  paid("hair_mohawk", "hair", "Mohawk", "rare", 150),
  paid("hair_space_buns", "hair", "Space buns", "rare", 150),

  // Hair colours
  free("hc_black", "hairColor", "Black"),
  free("hc_brown", "hairColor", "Brown"),
  free("hc_blonde", "hairColor", "Blonde"),
  free("hc_red", "hairColor", "Red"),
  free("hc_gray", "hairColor", "Silver"),
  paid("hc_pink", "hairColor", "Bubblegum pink", "rare", 120),
  paid("hc_blue", "hairColor", "Electric blue", "rare", 120),
  paid("hc_green", "hairColor", "Lime", "rare", 120),
  paid("hc_purple", "hairColor", "Ultraviolet", "epic", 250),
  paid("hc_fire", "hairColor", "Fire orange", "epic", 250),
  paid("hc_white", "hairColor", "Snow white", "rare", 120),

  // Facial hair (hair colour)
  free("beard_none", "beard", "None"),
  free("beard_stubble", "beard", "Stubble"),
  free("beard_goatee", "beard", "Goatee"),
  free("beard_full", "beard", "Full beard"),
  free("beard_chinstrap", "beard", "Chinstrap"),

  // Outfits
  free("outfit_tee", "outfit", "Sky tee"),
  free("outfit_tee_coral", "outfit", "Coral tee"),
  paid("outfit_hoodie", "outfit", "Cosy hoodie", "common", 60),
  paid("outfit_jersey", "outfit", "Striped jersey", "common", 80),
  paid("outfit_overalls", "outfit", "Denim overalls", "common", 90),
  paid("outfit_chef", "outfit", "Chef's coat", "rare", 140),
  paid("outfit_poncho", "outfit", "Fiesta poncho", "rare", 160),
  paid("outfit_tuxedo", "outfit", "Tuxedo", "rare", 200),
  paid("outfit_flamenco", "outfit", "Flamenco ruffles", "epic", 320),
  paid("outfit_charro", "outfit", "Charro jacket", "epic", 350),
  paid("outfit_astronaut", "outfit", "Astronaut suit", "epic", 400),
  paid("outfit_hero", "outfit", "Superhero cape", "legendary", 750),

  // Hats
  free("hat_none", "hat", "No hat"),
  paid("hat_beanie", "hat", "Beanie", "common", 50),
  paid("hat_cap", "hat", "Baseball cap", "common", 60),
  paid("hat_party", "hat", "Party hat", "common", 70),
  paid("hat_beret", "hat", "Beret", "rare", 120),
  paid("hat_headphones", "hat", "Headphones", "rare", 150),
  paid("hat_flowers", "hat", "Flower crown", "rare", 160),
  paid("hat_sombrero", "hat", "Sombrero", "rare", 180),
  unlock("hat_grad", "hat", "Graduation cap", "lessons_25"),
  paid("hat_wizard", "hat", "Wizard hat", "epic", 350),
  paid("hat_crown", "hat", "Royal crown", "legendary", 800),

  // Face
  free("face_none", "face", "Nothing"),
  paid("face_mustache", "face", "Mustache", "common", 50),
  paid("face_shades", "face", "Sunglasses", "common", 60),
  paid("face_round", "face", "Round glasses", "rare", 100),
  paid("face_hearts", "face", "Heart glasses", "rare", 140),
  paid("face_stars", "face", "Star glasses", "epic", 260),
  paid("face_paint", "face", "Fiesta face paint", "epic", 280),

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

  // Pets
  free("pet_none", "pet", "No pet"),
  paid("pet_turtle", "pet", "Turtle", "common", 120),
  paid("pet_dog", "pet", "Puppy", "rare", 200),
  paid("pet_cat", "pet", "Kitten", "rare", 200),
  unlock("pet_owl", "pet", "Night owl", "night_owl"),
  paid("pet_parrot", "pet", "Parrot", "epic", 350),
  paid("pet_llama", "pet", "Llama", "epic", 400),
  paid("pet_dragon", "pet", "Baby dragon", "legendary", 1000),
  paid("pet_frog", "pet", "Froggy", "common", 90),
  paid("pet_hamster", "pet", "Hamster", "common", 100),
  paid("pet_bunny", "pet", "Bunny", "common", 120),
  paid("pet_chick", "pet", "Chick", "common", 80),
  paid("pet_good_boy", "pet", "Good boy", "common", 150),
  paid("pet_poodle", "pet", "Poodle", "rare", 220),
  paid("pet_penguin", "pet", "Penguin", "rare", 180),
  paid("pet_sloth", "pet", "Sloth", "rare", 200),
  paid("pet_koala", "pet", "Koala", "rare", 220),
  paid("pet_panda", "pet", "Panda", "rare", 240),
  paid("pet_fox", "pet", "Fox", "rare", 250),
  paid("pet_otter", "pet", "Otter", "epic", 300),
  paid("pet_ghost", "pet", "Friendly ghost", "epic", 300),
  paid("pet_octopus", "pet", "Octopus", "epic", 320),
  paid("pet_robot", "pet", "Robo-buddy", "epic", 350),
  paid("pet_wolf", "pet", "Wolf", "epic", 380),
  paid("pet_trex", "pet", "T-rex", "epic", 480),
  paid("pet_unicorn", "pet", "Unicorn", "legendary", 900),
  paid("pet_phoenix", "pet", "Phoenix", "legendary", 1200),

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

/** What a brand-new learner looks like (all free pieces). */
export const DEFAULT_LOOK: AvatarLook = {
  skin: "skin_peach",
  faceShape: "shape_round",
  eyes: "eyes_dot",
  eyeColor: "ec_brown",
  brows: "brows_soft",
  nose: "nose_button",
  mouth: "mouth_smile",
  cheeks: "cheeks_blush",
  beard: "beard_none",
  effect: "effect_light",
  hair: "hair_short",
  hairColor: "hc_brown",
  outfit: "outfit_tee",
  hat: "hat_none",
  face: "face_none",
  frame: "frame_none",
  bg: "bg_plain",
  pet: "pet_none",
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

/** A random look from pieces the learner may wear ("Surprise me"). Hats, glasses and pets are sometimes left off. */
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
