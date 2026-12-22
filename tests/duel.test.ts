import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { duelRounds, duelStatus } from "../src/lib/duel.ts";

test("a duel asks both players exactly the same questions", () => {
  const mine = duelRounds(1234, 10);
  const theirs = duelRounds(1234, 10);
  for (let i = 0; i < 80; i++) assert.deepEqual(mine(i), theirs(i));
  const other = duelRounds(1235, 10);
  assert.ok(Array.from({ length: 20 }, (_, i) => mine(i).item.es !== other(i).item.es).some(Boolean));
});

test("every duel question has four different answers, one of them right, and no early repeats", () => {
  const round = duelRounds(77, 0);
  const seen = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const { item, options } = round(i);
    assert.equal(options.length, 4);
    assert.equal(new Set(options).size, 4);
    assert.ok(options.includes(item.en));
    seen.add(item.es);
  }
  assert.equal(seen.size, 30);
});

test("duel status from both scores", () => {
  const status = (my_score: number | null, their_score: number | null, is_open = true) => duelStatus({ my_score, their_score, is_open });
  assert.equal(status(null, null), "your-turn");
  assert.equal(status(10, null), "waiting");
  assert.equal(status(10, 5), "won");
  assert.equal(status(5, 10), "lost");
  assert.equal(status(5, 5), "tie");
  assert.equal(status(5, null, false), "expired");
  assert.equal(status(5, 4, false), "won");
});

test("migration 0016: the duels table is closed to browsers and only its functions touch it", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0016_hide_profile_and_duels.sql", import.meta.url), "utf8").toLowerCase();
  assert.match(sql, /alter table public\.duels enable row level security/);
  assert.doesNotMatch(sql, /create policy/);
});
