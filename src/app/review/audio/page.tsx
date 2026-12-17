import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { AudioReview } from "@/components/AudioReview";
import { Lola } from "@/components/Lola";

export const dynamic = "force-dynamic";

/** Phrases in a hands-free session: short enough for a walk round the block. */
const AUDIO_REVIEW_PHRASES = 10;

/** Hands-free review: due phrases first, topped up with recently seen ones. */
export default async function AudioReviewPage() {
  const supabase = await getClient();
  const [{ data: due }, { data: recent }] = await Promise.all([
    supabase
      .from("user_words")
      .select("term, translation, lesson_slug")
      .lte("next_review", new Date().toISOString())
      .order("next_review")
      .limit(AUDIO_REVIEW_PHRASES),
    supabase
      .from("user_words")
      .select("term, translation, lesson_slug")
      .order("last_seen", { ascending: false })
      .limit(AUDIO_REVIEW_PHRASES),
  ]);

  // Due phrases first, then recent ones, each phrase once.
  const items: { es: string; en: string; lessonSlug?: string }[] = [];
  const seen = new Set<string>();
  for (const word of [...(due ?? []), ...(recent ?? [])]) {
    if (items.length >= AUDIO_REVIEW_PHRASES) break;
    if (seen.has(word.term)) continue;
    seen.add(word.term);
    items.push({ es: word.term, en: word.translation, lessonSlug: word.lesson_slug ?? undefined });
  }

  if (items.length === 0) {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <Lola mood="smug" size={88} className="mx-auto" />
        <h1 className="mt-3 text-xl font-bold">Nothing to review yet</h1>
        <p className="mt-1 text-muted">Learn a few phrases first, then come back with your headphones.</p>
        <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Go to lessons
        </Link>
      </div>
    );
  }
  return <AudioReview items={items} />;
}
