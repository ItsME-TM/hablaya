import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { normalize, scoreAttempt, PASS_SCORE } from "@/lib/score";
import { answerXp, MAX_ANSWERS } from "@/lib/answerXp";
import { recordActivity, safeDay } from "@/lib/awards";
import { oneOf, optStr, readJson, str } from "@/lib/validate";

const MODES = ["speak", "type", "choose", "tiles", "listen"] as const;
// Legendary runs and jump tests use their own lives in the browser, so they never cost hearts.
const PRACTICES = ["learn", "review", "placement", "legendary", "jump"] as const;

/**
 * Saves an attempt and updates the word's spaced-repetition schedule (one locked DB call),
 * adds XP (up to a daily limit, see answerXp.ts) and, in lessons, takes a heart on a miss.
 * Body: term, translation, transcript, lessonSlug?, mode?, exact? (choose/tiles must match exactly),
 * practice? ("learn" costs hearts), day? (browser's local YYYY-MM-DD).
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const term = str(body?.term, 200);
  const translation = str(body?.translation, 200);
  const transcript = typeof body?.transcript === "string" ? body.transcript.slice(0, 500) : null;
  const lessonSlug = optStr(body?.lessonSlug, 80);
  if (!body || !term || !translation || transcript === null || lessonSlug === null) {
    return NextResponse.json({ error: "term, translation and transcript are required" }, { status: 400 });
  }
  const mode = oneOf(body.mode, MODES, "speak");
  const practice = oneOf(body.practice, PRACTICES, "learn");

  let score = scoreAttempt(term, transcript);
  if (body.exact === true && normalize(term) !== normalize(transcript)) score = Math.min(score, 60);
  const passed = score >= PASS_SCORE;

  // Read before saving, so this answer isn't counted among the earlier ones. If it fails, the answer still earns.
  const { data: earlier } = await supabase
    .from("attempts")
    .select("target")
    .gte("score", PASS_SCORE)
    .neq("mode", "game")
    .gte("created_at", new Date(Date.now() - 864e5).toISOString())
    .limit(MAX_ANSWERS);
  const xp = answerXp(passed, term, (earlier ?? []).map((a) => a.target as string));

  const { data: saved, error } = await supabase.rpc("record_word_attempt", {
    p_term: term,
    p_translation: translation,
    p_lesson_slug: lessonSlug ?? null,
    p_transcript: transcript,
    p_score: score,
    p_passed: passed,
    p_mode: mode,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const loseHeart = !passed && practice === "learn";
  const [, hearts] = await Promise.all([
    recordActivity(supabase, safeDay(body.day), xp),
    loseHeart ? supabase.rpc("change_hearts", { p_delta: -1 }).then((r) => (r.data as number | null) ?? null) : Promise.resolve(null),
  ]);

  const row = Array.isArray(saved) ? (saved[0] as { out_next_review?: string } | undefined) : undefined;
  return NextResponse.json({ score, passed, nextReview: row?.out_next_review ?? null, hearts });
}
