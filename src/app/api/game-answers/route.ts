import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { PASS_SCORE } from "@/lib/score";
import { GAMES, MAX_GAME_ANSWERS, summarizeGameAnswers, type GameAnswer, type GameId } from "@/lib/games";
import { readJson, str } from "@/lib/validate";

/**
 * A finished game's answers update word memory (the same spaced repetition as lessons and Review).
 * Body: game (game id), answers: [{ es, ok, helped? }].
 * - Misses always count, so a phrase missed in a game comes back in Review soon.
 * - Right answers only count when the phrase is due: games are quicker and easier than lessons, so
 *   replaying them can't push phrases weeks ahead.
 * - Only phrases the learner already has (from lessons); no XP here (the game bonus covers it).
 * Saved with mode "game", which api/progress ignores when checking lessons, review and placement.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const game = GAMES.find((g) => g.id === body?.game)?.id as GameId | undefined;
  if (!body || !game || !Array.isArray(body.answers)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const answers: GameAnswer[] = [];
  for (const a of body.answers.slice(0, MAX_GAME_ANSWERS * 4) as unknown[]) {
    const v = a as Record<string, unknown> | null;
    const es = str(v?.es, 200);
    if (es && typeof v?.ok === "boolean") answers.push({ es, ok: v.ok, helped: v.helped === true });
  }

  const scored = summarizeGameAnswers(game, answers);
  if (scored.length === 0) return NextResponse.json({ updated: 0 });

  const { data: known, error } = await supabase
    .from("user_words")
    .select("term, translation, lesson_slug, next_review")
    .in(
      "term",
      scored.map((s) => s.es),
    );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = Date.now();
  const words = new Map((known ?? []).map((w) => [w.term as string, w]));
  const updates = scored.filter((s) => {
    const w = words.get(s.es);
    if (!w) return false; // not learned yet (preview phrase)
    return s.score < PASS_SCORE || Date.parse(w.next_review as string) <= now; // right answers only when due
  });

  const results = await Promise.all(
    updates.map((s) => {
      const w = words.get(s.es)!;
      return supabase.rpc("record_word_attempt", {
        p_term: s.es,
        p_translation: w.translation,
        p_lesson_slug: w.lesson_slug ?? null,
        p_transcript: `(game: ${game})`,
        p_score: s.score,
        p_passed: s.score >= PASS_SCORE,
        p_mode: "game",
      });
    }),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return NextResponse.json({ error: failed.error.message }, { status: 500 });

  return NextResponse.json({ updated: updates.length, missed: updates.filter((s) => s.score < PASS_SCORE).length });
}
