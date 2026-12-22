import type { SupabaseClient } from "@supabase/supabase-js";

/** Finished path lessons (RLS: the learner's own rows). */
export async function finishedLessonSlugs(supabase: SupabaseClient): Promise<string[]> {
  const { data, error } = await supabase.from("lesson_progress").select("lesson_slug").gt("crowns", 0);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.lesson_slug as string);
}
