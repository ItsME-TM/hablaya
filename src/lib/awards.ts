import type { createClient } from "@/lib/supabase/server";
import { addDays, streakFrom, todayRef } from "@/lib/progress";
import { badgeById, qualifyingBadges, type Badge } from "@/lib/badges";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Accepts the browser's local day (YYYY-MM-DD); falls back to the UTC date. */
export function safeDay(day: unknown): string {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : new Date().toISOString().slice(0, 10);
}

/** Adds XP/seconds/lessons to today and the profile total (one RPC). Returns true if a streak freeze was used. */
export async function recordActivity(supabase: Supabase, day: string, xp: number, seconds = 0, lessons = 0) {
  const { data } = await supabase.rpc("record_activity", { p_day: day, p_xp: xp, p_seconds: seconds, p_lessons: lessons });
  return data === true;
}

/** Inserts badges the user doesn't have yet and returns only the new ones. Streak badges also earn a freeze (max 2). */
export async function awardBadges(supabase: Supabase, userId: string, ids: string[]): Promise<Badge[]> {
  if (!ids.length) return [];
  const { data } = await supabase
    .from("user_badges")
    .upsert(
      ids.map((badge) => ({ user_id: userId, badge })),
      { onConflict: "user_id,badge", ignoreDuplicates: true },
    )
    .select("badge");
  const fresh = (data ?? []).map((r) => r.badge as string);

  if (fresh.some((b) => b.startsWith("streak_"))) await supabase.rpc("grant_streak_freeze");
  return fresh.map((id) => badgeById(id)).filter((b): b is Badge => !!b);
}

/** Current streak from daily_activity (last 120 days). */
export async function currentStreak(supabase: Supabase, day: string) {
  const { data } = await supabase.from("daily_activity").select("day").gte("day", addDays(day, -120));
  const days = (data ?? []).map((r) => r.day as string);
  return streakFrom(days, todayRef([...days, day]));
}

/** Checks the stat-based badges after a lesson/story/review and awards new ones. */
export async function checkBadges(
  supabase: Supabase,
  userId: string,
  opts: { day: string; perfect?: boolean; hour?: number | null; extra?: string[] },
) {
  const [{ count: lessonsDone }, { count: wordsLearned }, streak] = await Promise.all([
    supabase.from("lesson_progress").select("*", { count: "exact", head: true }).not("lesson_slug", "like", "story:%"),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    currentStreak(supabase, opts.day),
  ]);
  const ids = qualifyingBadges({
    lessonsDone: lessonsDone ?? 0,
    wordsLearned: wordsLearned ?? 0,
    streak,
    perfect: !!opts.perfect,
    hour: typeof opts.hour === "number" ? opts.hour : null,
  });
  const badges = await awardBadges(supabase, userId, [...ids, ...(opts.extra ?? [])]);
  return { badges, streak };
}
