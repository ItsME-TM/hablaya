import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { ALL_ITEMS } from "@/data/lessons";
import { getDrillProfile } from "@/lib/lessonSource";
import { buildReviewExercises } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";
import { Lola } from "@/components/Lola";

export const dynamic = "force-dynamic";

/** Phrases per mistakes session. */
const MISTAKES_PER_SESSION = 12;

/**
 * Practise mistakes: the phrases missed most recently (lowest last score first), as a review.
 * It counts as a review, so it also earns a heart back.
 */
export default async function MistakesPage() {
  const { supabase } = await getUser();
  const [{ data }, profile] = await Promise.all([
    supabase
      .from("user_words")
      .select("term, translation, lesson_slug")
      .gt("times_wrong", 0)
      .order("last_score", { ascending: true, nullsFirst: false })
      .order("last_seen", { ascending: false })
      .limit(MISTAKES_PER_SESSION),
    getDrillProfile(supabase),
  ]);

  if (!data || data.length === 0) {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <Lola mood="shocked" size={88} className="mx-auto" />
        <h1 className="mt-3 text-xl font-bold">No mistakes to fix</h1>
        <p className="mt-1 text-muted">Either you&apos;re brilliant or you haven&apos;t started. Either way: a lesson!</p>
        <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Go to lessons
        </Link>
      </div>
    );
  }

  const items = data.map((w) => ({ es: w.term, en: w.translation, lessonSlug: w.lesson_slug ?? undefined }));
  return (
    <Drill
      exercises={buildReviewExercises(items, [...items, ...ALL_ITEMS])}
      practice="review"
      title="🩹 Practise mistakes"
      sass={(profile?.sass as Sass) ?? "spicy"}
    />
  );
}
