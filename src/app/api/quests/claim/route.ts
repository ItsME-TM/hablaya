import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { allQuestsDone, questStatsFrom, questsFor } from "@/lib/daily";
import { QUEST_CHEST_GEMS } from "@/lib/rewards";
import { readJson, str } from "@/lib/validate";

/** The browser's local midnight can't be further than this from now (time zones span about 26 hours). */
const MAX_MIDNIGHT_AGE_MS = 50 * 3600_000;

/**
 * Opens today's quest chest. The browser says which day it is and when its midnight was; the server counts
 * the quests from the saved rows itself (never trusting the browser's numbers), then record_quest_chest
 * pays the gems once per day.
 * Body: day (YYYY-MM-DD, local), midnight (ISO time of local midnight).
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const day = str(body?.day, 10);
  const midnight = str(body?.midnight, 40);
  const midnightMs = midnight ? Date.parse(midnight) : NaN;
  const now = Date.now();
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(midnightMs) || midnightMs > now || now - midnightMs > MAX_MIDNIGHT_AGE_MS) {
    return NextResponse.json({ error: "Your device date looks off." }, { status: 400 });
  }
  const since = new Date(midnightMs).toISOString();

  const [{ data: activity }, { data: sessions }, { count: talks }] = await Promise.all([
    supabase.from("daily_activity").select("xp, seconds, lessons").eq("day", day).maybeSingle(),
    supabase.from("sessions").select("kind").gte("started_at", since),
    supabase.from("conversations").select("*", { count: "exact", head: true }).gte("updated_at", since),
  ]);
  const stats = questStatsFrom({
    activity,
    sessionKinds: (sessions ?? []).map((s) => s.kind as string),
    talks: talks ?? 0,
  });
  if (!allQuestsDone(questsFor(day), stats)) {
    return NextResponse.json({ error: "Finish all three quests first." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("record_quest_chest", { p_day: day, p_gems: QUEST_CHEST_GEMS });
  const row = Array.isArray(data) ? (data[0] as { ok: boolean; message: string; gems: number | null } | undefined) : undefined;
  if (error || !row) return NextResponse.json({ error: "The chest is stuck. Try again in a moment." }, { status: 500 });
  if (!row.ok) return NextResponse.json({ error: row.message }, { status: 409 });
  return NextResponse.json({ gems: QUEST_CHEST_GEMS, total: row.gems });
}
