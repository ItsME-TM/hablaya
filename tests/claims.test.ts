import { test } from "node:test";
import assert from "node:assert/strict";
import { userFromClaims } from "../src/lib/supabase/claims.ts";

test("a verified token gives the user's id and email", () => {
  assert.deepEqual(userFromClaims({ sub: "u-1", email: "a@b.co", role: "authenticated" } as never), { id: "u-1", email: "a@b.co" });
});

test("no token, or a token with no user, means signed out", () => {
  assert.equal(userFromClaims(null), null);
  assert.equal(userFromClaims(undefined), null);
  assert.equal(userFromClaims({}), null);
  assert.equal(userFromClaims({ sub: "" }), null);
  assert.equal(userFromClaims({ sub: 42 }), null);
});

test("a missing or odd email is left out rather than guessed", () => {
  assert.deepEqual(userFromClaims({ sub: "u-2" }), { id: "u-2", email: undefined });
  assert.deepEqual(userFromClaims({ sub: "u-3", email: 7 }), { id: "u-3", email: undefined });
});
