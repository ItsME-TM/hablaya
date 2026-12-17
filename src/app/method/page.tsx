import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { LESSONS, UNITS } from "@/data/lessons";
import { currentUnit } from "@/lib/jump";
import { knownWords } from "@/lib/method";
import { MethodClient } from "@/components/MethodClient";

/**
 * "My method": the learner's own way of learning (The Linked Mind) as a daily and weekly routine:
 * learn one piece, recall it, ask why, explain it simply, use it, connect it to other subjects.
 */
export default async function MethodPage() {
  const supabase = await getClient();
  const [progress, due] = await Promise.all([
    supabase.from("lesson_progress").select("lesson_slug, crowns"),
    supabase.from("user_words").select("term", { count: "exact", head: true }).lte("next_review", new Date().toISOString()),
  ]);
  const doneSlugs = (progress.data ?? []).filter((row) => row.crowns > 0).map((row) => row.lesson_slug as string);
  const unitIndex = currentUnit(doneSlugs);
  const reachedUnit = unitIndex === null ? UNITS.length : unitIndex + 1;
  const done = new Set(doneSlugs);
  const nextLesson = LESSONS.find((lesson) => !done.has(lesson.slug)) ?? null;

  return (
    <div>
      <Link href="/" className="text-sm text-muted">
        ← Home
      </Link>
      <h1 className="mt-3 text-2xl font-bold">🧠 My learning method</h1>
      <p className="mt-1 text-muted">
        Build a web of Spanish, not a pile of facts: map it, hook it, ask why, explain it, recall it, use it, connect it.
      </p>
      <MethodClient
        reachedUnit={reachedUnit}
        known={[...knownWords(doneSlugs)]}
        nextLesson={nextLesson ? { slug: nextLesson.slug, title: nextLesson.title, emoji: nextLesson.emoji } : null}
        dueCount={due.count ?? 0}
      />
    </div>
  );
}
