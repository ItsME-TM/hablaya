import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  COSMETICS,
  DEFAULT_LOOK,
  SLOT_TABS,
  canWear,
  cosmeticById,
  lockedPieces,
  normalizeLook,
  randomLook,
  sameLook,
  sortForShelf,
  wearableLook,
  itemsForSlot,
} from "../src/lib/avatar.ts";
import { BADGES } from "../src/lib/badges.ts";
import { HERO_MODELS, heroModel } from "../src/data/heroes.ts";

const NONE = new Set<string>();

test("catalog: unique ids, every slot has a tab and a free piece, defaults are free", () => {
  assert.equal(new Set(COSMETICS.map((c) => c.id)).size, COSMETICS.length);
  for (const tab of SLOT_TABS) {
    assert.ok(itemsForSlot(tab.slot).some((c) => c.price === 0 && !c.badge), `free piece for ${tab.slot}`);
  }
  for (const [slot, id] of Object.entries(DEFAULT_LOOK)) {
    const item = cosmeticById(id);
    assert.equal(item?.slot, slot);
    assert.ok(item && canWear(item, NONE, NONE));
  }
});

test("catalog: badge rewards name real badges; paid pieces cost something", () => {
  const badgeIds = new Set(BADGES.map((b) => b.id));
  for (const item of COSMETICS) {
    if (item.badge) assert.ok(badgeIds.has(item.badge), `${item.id} badge ${item.badge}`);
    if (item.rarity !== "free" && item.rarity !== "badge") assert.ok(item.price > 0, item.id);
  }
});

test("catalog matches the cosmetic_items seeds in migrations 0006-0009 (prices live in the database)", () => {
  // Later migrations upsert over earlier ones, so read them in order and let the last row for an id win.
  const sql = ["0006_avatars.sql", "0007_avatar_more.sql", "0008_avatar_effects.sql", "0009_heroes.sql"]
    .map((file) => readFileSync(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"))
    .join("\n");
  const allRows = [...sql.matchAll(/\('([a-z_]+)', '([a-zA-Z]+)', (\d+), (NULL|'[a-z_0-9]+')\)/g)].map((m) => ({
    id: m[1],
    slot: m[2],
    price: Number(m[3]),
    badge: m[4] === "NULL" ? undefined : m[4].slice(1, -1),
  }));
  const rows = [...new Map(allRows.map((row) => [row.id, row])).values()];
  assert.equal(rows.length, COSMETICS.length);
  for (const item of COSMETICS) {
    const row = rows.find((r) => r.id === item.id);
    assert.ok(row, `${item.id} missing from the SQL seed`);
    assert.deepEqual(row, { id: item.id, slot: item.slot, price: item.price, badge: item.badge });
  }
});

test("normalizeLook: unknown or wrong-slot pieces fall back to the default", () => {
  assert.deepEqual(normalizeLook(null), DEFAULT_LOOK);
  const look = normalizeLook({ hat: "hat_crown", face: "hat_beanie", hero: 42, pet: "pet_dog", extra: "x" });
  assert.equal(look.hat, "hat_crown");
  assert.equal(look.face, DEFAULT_LOOK.face);
  assert.equal(look.hero, DEFAULT_LOOK.hero);
  // Pets were removed (0009): an old saved look's pet is simply dropped.
  assert.equal("pet" in look, false);
  assert.equal("extra" in look, false);
});

test("canWear / lockedPieces / wearableLook: bought, badge and free pieces", () => {
  const crown = cosmeticById("hat_crown")!;
  const grad = cosmeticById("hat_grad")!;
  assert.equal(canWear(crown, NONE, NONE), false);
  assert.equal(canWear(crown, new Set(["hat_crown"]), NONE), true);
  assert.equal(canWear(grad, NONE, NONE), false);
  assert.equal(canWear(grad, NONE, new Set([grad.badge!])), true);

  const trying = { ...DEFAULT_LOOK, hat: "hat_crown", hero: "hero_dragon" };
  assert.deepEqual(
    lockedPieces(trying, new Set(["hero_dragon"]), NONE).map((i) => i.id),
    ["hat_crown"],
  );
  assert.deepEqual(wearableLook(trying, new Set(["hero_dragon"]), NONE), { ...DEFAULT_LOOK, hero: "hero_dragon" });
});

test("randomLook only uses wearable pieces; sameLook; shelf order", () => {
  for (let i = 0; i < 30; i++) {
    const look = randomLook(new Set(["hat_crown"]), NONE);
    assert.equal(lockedPieces(look, new Set(["hat_crown"]), NONE).length, 0);
  }
  assert.ok(sameLook(DEFAULT_LOOK, { ...DEFAULT_LOOK }));
  assert.ok(!sameLook(DEFAULT_LOOK, { ...DEFAULT_LOOK, hat: "hat_cap" }));
  const shelf = sortForShelf(itemsForSlot("hat"));
  assert.equal(shelf[0].price, 0);
  assert.equal(shelf.at(-1)?.id, "hat_crown");
});

test("heroes: every hero has a model, two are free, and pets are gone", () => {
  const heroes = itemsForSlot("hero");
  assert.ok(heroes.length >= 6);
  for (const hero of heroes) assert.ok(heroModel(hero.id), `model entry for ${hero.id}`);
  assert.deepEqual(new Set(HERO_MODELS.map((m) => m.id)), new Set(heroes.map((h) => h.id)));
  assert.ok(heroes.filter((h) => h.price === 0).length >= 2);
  assert.equal(COSMETICS.some((c) => c.id.startsWith("pet_")), false);
  for (const slot of ["faceShape", "eyes", "eyeColor", "brows", "nose", "mouth", "cheeks", "beard"] as const) {
    assert.ok(itemsForSlot(slot).filter((i) => i.price === 0).length >= 4, slot);
  }
  assert.deepEqual(new Set(SLOT_TABS.map((t) => t.slot)), new Set(Object.keys(DEFAULT_LOOK)));
});

test("0009 refunds owned pets before deleting them, in one transaction", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0009_heroes.sql", import.meta.url), "utf8");
  const refund = sql.indexOf("INSERT INTO public.wallets");
  const removeOwned = sql.indexOf("DELETE FROM public.user_cosmetics");
  const removeItems = sql.indexOf("DELETE FROM public.cosmetic_items");
  assert.ok(sql.includes("BEGIN;") && sql.includes("COMMIT;"));
  assert.ok(refund > 0 && refund < removeOwned && removeOwned < removeItems);
});

test("normalizeLook: a look saved before the face builder gets the new face defaults", () => {
  const old = normalizeLook({ skin: "skin_deep", hat: "hat_crown" });
  assert.equal(old.skin, "skin_deep");
  assert.equal(old.eyes, DEFAULT_LOOK.eyes);
  assert.equal(old.faceShape, DEFAULT_LOOK.faceShape);
});
