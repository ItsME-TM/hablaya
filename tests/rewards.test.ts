import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boostActive,
  boostMinutesLeft,
  leagueDaysLeft,
  leagueTier,
  leagueZone,
  shopItem,
  weekStart,
  xpMultiplier,
  LEAGUE_TIERS,
  SHOP_ITEMS,
} from "../src/lib/rewards.ts";
import { buildLegendaryExercises } from "../src/lib/exercises.ts";

const NOW = Date.parse("2026-11-26T12:00:00Z");

test("weekStart: Monday of the week (Sunday belongs to the week before)", () => {
  assert.equal(weekStart("2026-11-23"), "2026-11-23"); // Monday
  assert.equal(weekStart("2026-11-26"), "2026-11-23"); // Thursday
  assert.equal(weekStart("2026-11-29"), "2026-11-23"); // Sunday
  assert.equal(weekStart("2026-11-30"), "2026-11-30"); // next Monday
  assert.equal(weekStart("2027-01-01"), "2026-12-28"); // across a year
});

test("leagueDaysLeft: Monday 7 … Sunday 1", () => {
  assert.equal(leagueDaysLeft("2026-11-23"), 7);
  assert.equal(leagueDaysLeft("2026-11-26"), 4);
  assert.equal(leagueDaysLeft("2026-11-29"), 1);
});

test("leagueZone: top 3 promote, bottom 3 demote only in groups of 6+", () => {
  assert.equal(leagueZone(1, 10, 1), "promote");
  assert.equal(leagueZone(3, 10, 1), "promote");
  assert.equal(leagueZone(4, 10, 2), "stay");
  assert.equal(leagueZone(8, 10, 2), "demote");
  assert.equal(leagueZone(10, 10, 2), "demote");
  assert.equal(leagueZone(5, 5, 2), "stay"); // small group: nobody drops
  assert.equal(leagueZone(10, 10, 1), "stay"); // Bronze can't drop
  assert.equal(leagueZone(1, 10, LEAGUE_TIERS.length), "stay"); // top tier can't rise
});

test("leagueTier: clamps to the known tiers", () => {
  assert.equal(leagueTier(1).name, "Bronze");
  assert.equal(leagueTier(0).name, "Bronze");
  assert.equal(leagueTier(99).name, "Diamond");
});

test("XP boost: active only before its end time", () => {
  const later = new Date(NOW + 5 * 60_000 + 1).toISOString();
  const earlier = new Date(NOW - 1000).toISOString();
  assert.equal(boostActive(later, NOW), true);
  assert.equal(boostActive(earlier, NOW), false);
  assert.equal(boostActive(null, NOW), false);
  assert.equal(xpMultiplier(later, NOW), 2);
  assert.equal(xpMultiplier(earlier, NOW), 1);
  assert.equal(boostMinutesLeft(later, NOW), 6);
  assert.equal(boostMinutesLeft(earlier, NOW), 0);
});

test("shop items: prices mirror buy_item() in 0004_gems_leagues.sql", () => {
  assert.equal(shopItem("streak_freeze").price, 50);
  assert.equal(shopItem("heart_refill").price, 40);
  assert.equal(shopItem("xp_boost").price, 60);
  assert.equal(SHOP_ITEMS.length, 3);
});

test("buildLegendaryExercises: every phrase twice, recall only", () => {
  const items = [
    { es: "hola amigo", en: "hi friend" },
    { es: "buenos días", en: "good morning" },
    { es: "¿cómo estás?", en: "how are you?" },
  ];
  const exercises = buildLegendaryExercises(items, items);
  assert.equal(exercises.length, items.length * 2);
  for (const ex of exercises) {
    assert.notEqual(ex.kind, "choose");
    assert.notEqual(ex.kind, "match");
  }
  for (const item of items) {
    const count = exercises.filter((ex) => ex.kind !== "match" && ex.item.es === item.es).length;
    assert.equal(count, 2);
  }
});
