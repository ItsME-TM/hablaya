import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { SCENARIOS } from "@/data/lessons";
import { int, isUuid, readJson } from "@/lib/validate";
import { cleanCallLines } from "@/lib/callLog";

/**
 * Saves what was said on a live call when it ends (the call page sends it on hang-up). The daily learning job
 * turns the learner's lines into Review cards, then trims the text. Saving twice is harmless (same call id).
 * If migration 0012 isn't run yet, the call still worked; this just answers that nothing was saved.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  if (!body || !isUuid(body.id)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const scenario = SCENARIOS.find((s) => s.id === body.scenarioId);
  if (!scenario) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const turns = cleanCallLines(body.lines);
  const youTurns = turns.filter((t) => t.who === "you").length;
  if (youTurns === 0) return NextResponse.json({ saved: false });
  const seconds = int(body.seconds, 0, 3600, 0);

  const { error } = await supabase.from("call_logs").upsert(
    {
      id: body.id,
      user_id: user.id,
      scenario: scenario.id,
      level: int(body.level, 1, 5, 1),
      started_at: new Date(Date.now() - seconds * 1000).toISOString(),
      seconds,
      you_turns: youTurns,
      turns,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (error) {
    console.warn("[call] call not saved:", error.message);
    return NextResponse.json({ saved: false });
  }
  return NextResponse.json({ saved: true });
}
