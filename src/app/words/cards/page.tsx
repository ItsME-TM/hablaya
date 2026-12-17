import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { Flashcards } from "@/components/Flashcards";
import { Lola } from "@/components/Lola";

export const dynamic = "force-dynamic";

/** Cards in one round. */
const CARDS_PER_ROUND = 20;

/** Flashcards from My words: the phrases coming up for review soonest (the shakiest) first. */
export default async function FlashcardsPage() {
  const supabase = await getClient();
  const { data } = await supabase
    .from("user_words")
    .select("term, translation")
    .order("next_review")
    .limit(CARDS_PER_ROUND);
  const cards = (data ?? []).map((w) => ({ es: w.term as string, en: w.translation as string }));

  if (cards.length === 0) {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <Lola mood="thinking" size={88} className="mx-auto" />
        <h1 className="mt-3 text-xl font-bold">No cards yet</h1>
        <p className="mt-1 text-muted">Every phrase you meet in a lesson becomes a card.</p>
        <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Go to lessons
        </Link>
      </div>
    );
  }
  return <Flashcards cards={cards} />;
}
