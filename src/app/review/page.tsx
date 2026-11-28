import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { ALL_ITEMS } from "@/data/lessons";
import { getDrillProfile } from "@/lib/lessonSource";
import { buildReviewExercises } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";
import { Lola } from "@/components/Lola";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const { supabase } = await getUser();
  const [{ data }, profile] = await Promise.all([
    supabase
      .from("user_words")
      .select("term, translation, lesson_slug")
      .lte("next_review", new Date().toISOString())
      .order("next_review")
      .limit(15),
    getDrillProfile(supabase),
  ]);

  if (!data || data.length === 0) {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <Lola mood="smug" size={88} className="mx-auto" />
        <h1 className="mt-3 text-xl font-bold">Nothing to review</h1>
        <p className="mt-1 text-muted">Suspiciously organised of you. Learn new phrases and they&apos;ll come back here at the right time.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/review/mistakes" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            🩹 Practise mistakes
          </Link>
          <Link href="/review/audio" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            🎧 Hands-free
          </Link>
          <Link href="/words" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            My words
          </Link>
          <Link href="/learn" className="btn-3d rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
            Go to lessons
          </Link>
        </div>
      </div>
    );
  }

  const items = data.map((w) => ({ es: w.term, en: w.translation, lessonSlug: w.lesson_slug ?? undefined }));
  return (
    <Drill
      exercises={buildReviewExercises(items, [...items, ...ALL_ITEMS])}
      practice="review"
      title="🔁 Review"
      sass={(profile?.sass as Sass) ?? "spicy"}
    />
  );
}
