/** Just the parts of the signed-in user that the app reads. */
export type SignedInUser = { id: string; email?: string };

/**
 * Turns verified session-token claims into the signed-in user. A token without a subject (no user) gives
 * null, so callers keep refusing signed-out requests. Pure, so the unit tests (plain Node) can load it.
 */
export function userFromClaims(claims: { sub?: unknown; email?: unknown } | null | undefined): SignedInUser | null {
  if (!claims || typeof claims.sub !== "string" || !claims.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
}
