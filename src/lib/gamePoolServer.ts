import type { SupabaseClient } from "@supabase/supabase-js";
import { gamePool, type WordStats } from "@/lib/games";

/**
 * The signed-in learner's game words: phrases from lessons they've finished, weighted by their review
 * stats (RLS keeps both queries to their own rows).
 */
export async function getGamePool(supabase: SupabaseClient) {
  const [{ data: lessons }, { data: words }] = await Promise.all([
    supabase.from("lesson_progress").select("lesson_slug, crowns").gt("crowns", 0),
    supabase.from("user_words").select("term, times_correct, times_wrong, interval_days, last_score, next_review"),
  ]);
  return gamePool(
    (lessons ?? []).map((r) => r.lesson_slug as string),
    (words ?? []) as WordStats[],
  );
}
