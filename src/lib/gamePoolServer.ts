import type { SupabaseClient } from "@supabase/supabase-js";
import { gamePool, lessonPhraseCount, type WordStats } from "@/lib/games";

/** Finished path lessons (RLS: the learner's own rows). */
async function finishedLessonSlugs(supabase: SupabaseClient): Promise<string[]> {
  const { data } = await supabase.from("lesson_progress").select("lesson_slug").gt("crowns", 0);
  return (data ?? []).map((r) => r.lesson_slug as string);
}

/** The games list only needs how many phrases the learner's lessons give: one light query, no word stats. */
export async function getGamePhraseCount(supabase: SupabaseClient): Promise<number> {
  return lessonPhraseCount(await finishedLessonSlugs(supabase));
}

/**
 * The signed-in learner's game words: phrases from lessons they've finished, weighted by their review
 * stats (RLS keeps both queries to their own rows).
 */
export async function getGamePool(supabase: SupabaseClient) {
  const [slugs, { data: words }] = await Promise.all([
    finishedLessonSlugs(supabase),
    supabase.from("user_words").select("term, times_correct, times_wrong, interval_days, last_score, next_review"),
  ]);
  return gamePool(slugs, (words ?? []) as WordStats[]);
}
