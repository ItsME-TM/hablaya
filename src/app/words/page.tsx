import Link from "next/link";
import { getClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Every word met so far with a 0–5 mastery bar (from the spaced-repetition streak). */
export default async function WordsPage() {
  const supabase = await getClient();
  const { data } = await supabase
    .from("user_words")
    .select("term, translation, repetitions, times_correct, times_wrong, next_review")
    .order("repetitions", { ascending: false })
    .order("term");
  const words = data ?? [];
  const now = Date.now();

  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">My words</h1>
      <p className="text-sm text-muted">
        {words.length} words · bars fill as you remember them on review
      </p>
      {words.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/words/cards" className="btn-3d rounded-2xl bg-lavender py-3 text-center font-semibold text-white">
            🃏 Flashcards
          </Link>
          <Link href="/review/mistakes" className="btn-3d rounded-2xl border border-line bg-card py-3 text-center font-semibold">
            🩹 Practise mistakes
          </Link>
        </div>
      )}

      {words.length === 0 ? (
        <p className="card mt-5 p-5 text-center text-muted">No words yet. Start a lesson!</p>
      ) : (
        <ul className="card mt-5 divide-y divide-line">
          {words.map((w) => {
            const mastery = Math.min(5, w.repetitions as number);
            const due = new Date(w.next_review as string).getTime() <= now;
            return (
              <li key={w.term} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{w.term}</p>
                  <p className="truncate text-xs text-muted">{w.translation}</p>
                </div>
                {due && <span className="rounded-full bg-terra/10 px-2 py-0.5 text-[10px] font-semibold text-terra">due</span>}
                <div className="flex gap-0.5" aria-label={`Mastery ${mastery} of 5`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <span key={i} className={`h-4 w-1.5 rounded-full ${i < mastery ? "bg-olive" : "bg-line"}`} />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
