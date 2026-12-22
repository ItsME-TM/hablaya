import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { int, isUuid, readJson } from "@/lib/validate";

/**
 * Saves a duel score: { duel, score }. A route instead of a direct database call, so a score made with no signal can
 * wait in the outbox. Only the first score counts (submit_duel_score, migration 0016).
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  if (!body || !isUuid(body.duel) || typeof body.score !== "number") return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const { data, error } = await supabase.rpc("submit_duel_score", { p_duel: body.duel, p_score: int(body.score, 0, 10_000, 0) });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ saved: data === true });
}
