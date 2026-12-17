import type { SupabaseClient } from "@supabase/supabase-js";
import { baseTalkLevel, type TalkLevel } from "./talkLevel.ts";
import { focusIsFresh, type Focus } from "./adaptive.ts";

/** What Talk, calls and AI lessons know about the learner before they start. */
export type LearnerContext = {
  /** Words to work in, comma separated ("none yet" for a new learner). */
  weakList: string;
  weakTerms: string[];
  /** Words they already know well (from the daily job; empty until it has run). */
  strongTerms: string[];
  /** Scenes they practised in the last week (from the daily job). */
  recentScenes: string[];
  mild: boolean;
  level: TalkLevel;
  /** True when the level and words came from the daily job's learner_focus. */
  fromDailyJob: boolean;
};

const asLevel = (n: unknown): TalkLevel => Math.min(5, Math.max(1, Math.round(Number(n) || 1))) as TalkLevel;
const terms = (v: unknown): string[] => (Array.isArray(v) ? v.filter((t): t is string => typeof t === "string" && !!t.trim()) : []);

/**
 * Loads the learner's level and words. Uses the daily job's learner_focus when it is recent; otherwise (new
 * learner, job not set up yet, or migration 0012 not run, in which case the read just fails) it works them
 * out from progress like before: weakest 8 words and a level from words learned and chats.
 */
export async function loadLearnerContext(supabase: SupabaseClient, userId: string, now = new Date()): Promise<LearnerContext> {
  const [focusRes, profileRes] = await Promise.all([
    supabase.from("learner_focus").select("talk_level, focus_terms, strong_terms, recent_scenes, updated_at").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("sass").eq("id", userId).maybeSingle(),
  ]);
  const mild = profileRes.data?.sass === "mild";
  const focus = (focusRes.error ? null : focusRes.data) as Focus | null;

  if (focus && focusIsFresh(focus, now)) {
    const weakTerms = terms(focus.focus_terms);
    return {
      weakList: weakTerms.join(", ") || "none yet",
      weakTerms,
      strongTerms: terms(focus.strong_terms),
      recentScenes: terms(focus.recent_scenes),
      mild,
      level: asLevel(focus.talk_level),
      fromDailyJob: true,
    };
  }

  const [{ data: weak }, { count: wordsLearned }, { count: conversations }] = await Promise.all([
    supabase.from("user_words").select("term").eq("user_id", userId).order("times_wrong", { ascending: false }).limit(8),
    supabase.from("user_words").select("*", { count: "exact", head: true }).eq("user_id", userId).gte("times_correct", 1),
    supabase.from("conversations").select("*", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const weakTerms = (weak ?? []).map((w) => w.term as string);
  return {
    weakList: weakTerms.join(", ") || "none yet",
    weakTerms,
    strongTerms: [],
    recentScenes: [],
    mild,
    level: baseTalkLevel(wordsLearned ?? 0, conversations ?? 0),
    fromDailyJob: false,
  };
}
