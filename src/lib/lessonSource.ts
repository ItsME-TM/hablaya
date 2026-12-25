import type { SupabaseClient } from "@supabase/supabase-js";
import { LESSONS, type Lesson } from "@/data/lessons";
import { getAiLesson } from "@/lib/aiLesson";

// Works with the server client and the browser client (row-level security applies either way).
type Supabase = SupabaseClient;

/** The learner's AI-generated lessons (newest last), shaped like the starter lessons. */
export async function getAiLessons(supabase: Supabase): Promise<Lesson[]> {
  const { data } = await supabase
    .from("lessons")
    .select("slug, title, emoji, lesson_items(es, en, note, position)")
    .order("created_at");
  return (data ?? []).map((l) => ({
    slug: l.slug,
    title: l.title,
    emoji: l.emoji || "✨",
    items: [...((l.lesson_items as { es: string; en: string; note: string | null; position: number }[]) ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ es: i.es, en: i.en, note: i.note ?? undefined })),
  }));
}

/** Finds a starter lesson, or one of the learner's AI lessons. */
export async function getLesson(supabase: Supabase, slug: string): Promise<Lesson | null> {
  return LESSONS.find((l) => l.slug === slug) ?? getAiLesson(supabase, slug);
}

/** Hearts and Lola's sass level for the drill screens. */
export async function getDrillProfile(supabase: Supabase) {
  const { data } = await supabase.from("profiles").select("hearts, hearts_at, sass").maybeSingle();
  return data;
}
