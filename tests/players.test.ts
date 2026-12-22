import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COSMETICS, DEFAULT_LOOK } from "../src/lib/avatar.ts";
import {
  PIECES_FOR_SALE,
  boardFrom,
  boardScore,
  boughtLabel,
  gearOf,
  collectionValue,
  medal,
  modelsOf,
  ownedPieces,
  pageFrom,
} from "../src/lib/players.ts";

const items = [
  { id: "hero_dragon", bought_on: "2026-12-20" },
  { id: "right_axe", bought_on: "2026-12-10" },
  { id: "pet_dog", bought_on: "2026-12-09" }, // no longer in the app
  { id: "right_great_axe", bought_on: "2026-12-01" },
];

test("board and page from the address bar fall back to safe values", () => {
  assert.equal(boardFrom("week"), "week");
  assert.equal(boardFrom("gems"), "xp");
  assert.equal(boardFrom(undefined), "xp");
  assert.deepEqual(["3", "0", "-1", "abc", "1e9", undefined].map(pageFrom), [3, 1, 1, 1, 1, 1]);
});

test("boardScore and medal", () => {
  const row = { xp: 12345, week_xp: 60, items_value: 2500 };
  assert.deepEqual([boardScore(row, "xp"), boardScore(row, "week"), boardScore(row, "collection")], ["12,345 XP", "60 XP", "💎 2,500"]);
  assert.deepEqual([medal(1), medal(3), medal(4)], ["🥇", "🥉", "4"]);
});

test("collection: unknown pieces are dropped, value adds up, heroes get their own shelf", () => {
  const pieces = ownedPieces(items);
  assert.deepEqual(
    pieces.map((p) => p.item.id),
    ["hero_dragon", "right_axe", "right_great_axe"],
  );
  assert.equal(collectionValue(pieces), 2000 + 150 + 650);
  assert.deepEqual(
    gearOf(pieces).map((item) => item.id),
    ["right_great_axe", "right_axe"],
  );
  assert.equal(PIECES_FOR_SALE, COSMETICS.filter((c) => c.price > 0).length);
});

test("modelsOf: the hero in use first, no doubles", () => {
  const pieces = ownedPieces(items);
  assert.deepEqual(modelsOf(DEFAULT_LOOK, pieces).map((m) => m.id), ["hero_knight", "hero_dragon"]);
  assert.deepEqual(modelsOf({ ...DEFAULT_LOOK, hero: "hero_dragon" }, pieces).map((m) => m.id), ["hero_dragon"]);
});

test("boughtLabel", () => {
  assert.equal(boughtLabel("2026-12-22", "2026-12-22"), "today");
  assert.equal(boughtLabel("2026-12-21", "2026-12-22"), "yesterday");
  assert.equal(boughtLabel("2026-12-17", "2026-12-22"), "5 days ago");
  assert.equal(boughtLabel("2026-11-03", "2026-12-22"), "3 Nov 2026");
});

test("migration 0015: signed-in only, and nothing private is returned", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0015_public_profiles.sql", import.meta.url), "utf8");
  for (const fn of ["rank_board(text, date, int, int)", "public_profile(uuid, date)", "friend_players()"]) {
    assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC, anon;`), fn);
    assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION public.${fn} TO authenticated;`), fn);
  }
  const code = sql.replace(/--.*$/gm, "");
  for (const secret of ["auth.users", "email", "wallets", "friend_code", "conversations", "attempts", "push_subscriptions", "CREATE POLICY"]) {
    assert.equal(code.includes(secret), false, secret);
  }
});
