import Link from "next/link";
import { WordsList } from "@/components/WordsList";
import type { MyWord } from "@/lib/myWords";
import { getClient } from "@/lib/supabase/server";
import { allUserWords } from "@/lib/userWords";

export const dynamic = "force-dynamic";

/** Every word met so far with a 0–5 mastery bar (from the spaced-repetition streak). */
export default async function WordsPage() {
  const supabase = await getClient();
  const words = await allUserWords<MyWord>(
    supabase,
    "term, translation, repetitions, times_correct, times_wrong, last_score, next_review, created_at",
  );

  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">My words</h1>
      <p className="text-sm text-muted">
        {words.length} words · bars fill as you remember them on review
      </p>
      {words.length > 0 ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link href="/words/cards" className="btn-3d grid place-items-center rounded-2xl bg-lavender py-3 text-center font-semibold text-white">
              🃏 Flashcards
            </Link>
            <Link href="/review/mistakes" className="btn-3d grid place-items-center rounded-2xl border border-line bg-card py-3 text-center font-semibold">
              🩹 Practise mistakes
            </Link>
          </div>
          <WordsList words={words} now={Date.now()} />
        </>
      ) : (
        <p className="card mt-5 p-5 text-center text-muted">No words yet. Start a lesson!</p>
      )}
    </div>
  );
}
