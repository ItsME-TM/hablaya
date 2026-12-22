import { NextResponse } from "next/server";
import { finishedLessonSlugs } from "@/lib/finishedLessons";
import type { PracticeData, PracticeWord } from "@/lib/practice";
import { getUser } from "@/lib/supabase/server";
import { allUserWords } from "@/lib/userWords";

const COLUMNS = "term, translation, lesson_slug, times_correct, times_wrong, interval_days, last_score, next_review, last_seen";

/** The signed-in learner's words and finished lessons, for Review and Games (see lib/practice.ts). */
export async function GET() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  try {
    const [slugs, words, { data: profile }] = await Promise.all([
      finishedLessonSlugs(supabase),
      allUserWords<PracticeWord>(supabase, COLUMNS),
      supabase.from("profiles").select("sass").maybeSingle(),
    ]);
    return NextResponse.json({ slugs, words, sass: profile?.sass ?? null } satisfies PracticeData, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Couldn't load your words" }, { status: 500 });
  }
}
