import type { SupabaseClient } from "@supabase/supabase-js";
import type { Lesson } from "@/data/lessons";

/**
 * One of the learner's AI lessons, or null. On its own so the lesson page's browser code doesn't bring in every
 * built-in lesson (lessonSource.ts does). Only types may be imported from "@/data/lessons" here.
 */
export async function getAiLesson(supabase: SupabaseClient, slug: string): Promise<Lesson | null> {
  const { data } = await supabase
    .from("lessons")
    .select("slug, title, emoji, lesson_items(es, en, note, position)")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  return {
    slug: data.slug,
    title: data.title,
    emoji: data.emoji || "✨",
    items: [...((data.lesson_items as { es: string; en: string; note: string | null; position: number }[]) ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ es: i.es, en: i.en, note: i.note ?? undefined })),
  };
}
