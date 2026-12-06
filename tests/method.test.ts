import { test } from "node:test";
import assert from "node:assert/strict";
import { findHooks, looksAlike } from "../src/lib/hooks.ts";
import { MAP_LINKS, MAP_PARTS } from "../src/data/spanishMap.ts";
import { UNITS } from "../src/data/lessons.ts";
import {
  WHY_CARDS,
  emptyStore,
  knownWords,
  nextToExplain,
  usedKnownWords,
  weekStart,
  whyOfTheDay,
} from "../src/lib/method.ts";

test("hooks: cognates, hand-written hooks and false friends", () => {
  assert.ok(looksAlike("situacion", "situation"));
  assert.ok(looksAlike("rapido", "rapid"));
  assert.ok(looksAlike("estudiante", "student"));
  assert.ok(!looksAlike("tengo", "long"));

  assert.equal(findHooks({ es: "Es muy rápido", en: "It's very rapid" })[0]?.kind, "cognate");
  assert.equal(findHooks({ es: "La biblioteca", en: "The library" })[0]?.kind, "hook");
  const trap = findHooks({ es: "Estoy embarazada", en: "I'm pregnant" });
  assert.equal(trap[0]?.kind, "falseFriend");
  // Same spelling in both languages teaches nothing.
  assert.equal(findHooks({ es: "Internet", en: "Internet" }).length, 0);
  assert.ok(findHooks({ es: "Una situación muy importante y necesaria", en: "A very important and necessary situation" }).length <= 2);
});

test("map: links point at real parts, unit numbers exist", () => {
  const ids = new Set(MAP_PARTS.map((part) => part.id));
  assert.equal(ids.size, MAP_PARTS.length);
  for (const link of MAP_LINKS) assert.ok(ids.has(link.from) && ids.has(link.to), `${link.from} → ${link.to}`);
  for (const part of MAP_PARTS) for (const unit of part.units) assert.ok(unit >= 1 && unit <= UNITS.length, `${part.id} unit ${unit}`);
});

test("why of the day: only units reached, changes day to day", () => {
  for (let i = 0; i < 40; i++) {
    const day = `2026-01-${String((i % 28) + 1).padStart(2, "0")}`;
    assert.ok(whyOfTheDay(day, 2).unit <= 2);
  }
  assert.notEqual(whyOfTheDay("2026-01-01", 36).key, whyOfTheDay("2026-01-02", 36).key);
});

test("explain: gaps come back before new cards", () => {
  const store = emptyStore();
  assert.equal(nextToExplain(store, 1)?.key, WHY_CARDS[0].key);
  store.explained[WHY_CARDS[0].key] = "clear";
  store.explained[WHY_CARDS[2].key] = "gap";
  assert.equal(nextToExplain(store, 1)?.key, WHY_CARDS[2].key);
});

test("use it: counts learned words in a journal; weeks start on Monday", () => {
  const known = knownWords(["saludos", "presentarse"]);
  assert.ok(known.has("hola"));
  assert.deepEqual(usedKnownWords("¡Hola! Me llamo Ana. Hola otra vez", known).sort(), ["ana", "hola", "llamo"]);
  assert.equal(weekStart("2026-12-06"), "2026-11-30"); // a Sunday
  assert.equal(weekStart("2026-11-30"), "2026-11-30"); // a Monday
});
