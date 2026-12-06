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
import { GEAR, HERO_MODELS, TINTS, heroModel } from "../src/data/heroes.ts";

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

test("catalog matches the cosmetic_items seed in migration 0010 (prices live in the database)", () => {
  // 0010 holds the whole current catalog and deletes the 2D slots that earlier seeds added.
  const sql = readFileSync(new URL("../supabase/migrations/0010_hero_gear.sql", import.meta.url), "utf8");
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
  const look = normalizeLook({ gearRight: "right_axe", gearLeft: "right_sword", hero: 42, pet: "pet_dog", hat: "hat_crown" });
  assert.equal(look.gearRight, "right_axe");
  assert.equal(look.gearLeft, DEFAULT_LOOK.gearLeft);
  assert.equal(look.hero, DEFAULT_LOOK.hero);
  // Pets (0009) and the 2D pieces (0010) were removed: an old saved look simply drops them.
  assert.equal("pet" in look, false);
  assert.equal("hat" in look, false);
});

test("normalizeLook: a look saved before hero gear keeps its hero and gets the gear defaults", () => {
  const old = normalizeLook({ hero: "hero_mage", skin: "skin_deep", effect: "effect_fire" });
  assert.equal(old.hero, "hero_mage");
  assert.equal(old.effect, "effect_fire");
  assert.equal(old.gearRight, DEFAULT_LOOK.gearRight);
  assert.equal(old.tint, DEFAULT_LOOK.tint);
});

test("canWear / lockedPieces / wearableLook: bought, badge and free pieces", () => {
  const axe = cosmeticById("right_great_axe")!;
  const book = cosmeticById("left_book_open")!;
  assert.equal(canWear(axe, NONE, NONE), false);
  assert.equal(canWear(axe, new Set([axe.id]), NONE), true);
  assert.equal(canWear(book, NONE, NONE), false);
  assert.equal(canWear(book, NONE, new Set([book.badge!])), true);

  const trying = { ...DEFAULT_LOOK, gearRight: axe.id, hero: "hero_dragon" };
  assert.deepEqual(
    lockedPieces(trying, new Set(["hero_dragon"]), NONE).map((i) => i.id),
    [axe.id],
  );
  assert.deepEqual(wearableLook(trying, new Set(["hero_dragon"]), NONE), { ...DEFAULT_LOOK, hero: "hero_dragon" });
});

test("randomLook only uses wearable pieces; sameLook; shelf order", () => {
  const owned = new Set(["right_skull_staff"]);
  for (let i = 0; i < 30; i++) {
    const look = randomLook(owned, NONE);
    assert.equal(lockedPieces(look, owned, NONE).length, 0);
  }
  assert.ok(sameLook(DEFAULT_LOOK, { ...DEFAULT_LOOK }));
  assert.ok(!sameLook(DEFAULT_LOOK, { ...DEFAULT_LOOK, tint: "tint_ocean" }));
  const shelf = sortForShelf(itemsForSlot("gearRight"));
  assert.equal(shelf[0].price, 0);
  assert.equal(shelf.at(-1)?.id, "right_skull_staff");
});

test("heroes: every hero has a model, two are free, and the 2D pieces are gone", () => {
  const heroes = itemsForSlot("hero");
  assert.ok(heroes.length >= 6);
  for (const hero of heroes) assert.ok(heroModel(hero.id), `model entry for ${hero.id}`);
  assert.deepEqual(new Set(HERO_MODELS.map((m) => m.id)), new Set(heroes.map((h) => h.id)));
  assert.ok(heroes.filter((h) => h.price === 0).length >= 2);
  assert.equal(COSMETICS.some((c) => /^(pet|hat|outfit|hair|skin|eyes)_/.test(c.id)), false);
  assert.deepEqual(new Set(SLOT_TABS.map((t) => t.slot)), new Set(Object.keys(DEFAULT_LOOK)));
});

test("hero gear and colours: every piece has its model entry or theme", () => {
  for (const item of [...itemsForSlot("gearRight"), ...itemsForSlot("gearLeft")]) {
    const gear = GEAR[item.id];
    assert.ok(gear, `GEAR entry for ${item.id}`);
    assert.equal(gear.file === null, item.id.endsWith("_none"), item.id);
  }
  for (const item of itemsForSlot("tint")) assert.ok(TINTS[item.id], `TINTS entry for ${item.id}`);
});

test("0010 refunds owned 2D pieces before deleting them, in one transaction", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0010_hero_gear.sql", import.meta.url), "utf8");
  const refund = sql.indexOf("INSERT INTO public.wallets");
  const removeOwned = sql.indexOf("DELETE FROM public.user_cosmetics");
  const removeItems = sql.indexOf("DELETE FROM public.cosmetic_items");
  assert.ok(sql.includes("BEGIN;") && sql.includes("COMMIT;"));
  assert.ok(refund > 0 && refund < removeOwned && removeOwned < removeItems);
});
