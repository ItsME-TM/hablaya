import type { SupabaseClient } from "@supabase/supabase-js";
import { gamePool } from "@/lib/games";

/** The signed-in learner's game words: phrases from lessons they've finished (RLS keeps it to their rows). */
export async function getGamePool(supabase: SupabaseClient) {
  const { data } = await supabase.from("lesson_progress").select("lesson_slug, crowns").gt("crowns", 0);
  return gamePool((data ?? []).map((r) => r.lesson_slug as string));
}
