import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/progress";
import type { StreakGoal } from "@/lib/rewards";

/** Days of activity Home loads (streak, week strip, calendar start, monthly challenge). */
const ACTIVITY_DAYS = 120;
const WEAK_WORDS = 5;

export type ActivityRow = { day: string; xp: number; seconds: number; frozen: boolean };
export type LeagueRow = { place: number; name: string; xp: number; is_me: boolean; tier: number; week_start: string; my_moved: number };
export type HomeProfile = {
  xp: number;
  daily_goal_xp: number;
  streak_freezes: number;
  hearts: number;
  hearts_at: string;
  spanish_variety: string;
  voice_rate: number;
  /** null before migration 0005 (no onboarding then). */
  onboarded: boolean | null;
  display_name: string | null;
};

export type HomeData = {
  profile: HomeProfile | null;
  activity: ActivityRow[];
  learned: number;
  due: number;
  progress: { lesson_slug: string; crowns: number }[];
  badges: string[];
  weak: { term: string; translation: string; times_wrong: number }[];
  /** null = the shop isn't set up (migration 0004 not run). */
  gems: number | null;
  boostUntil: string | null;
  /** null = leagues aren't set up (migration 0004 not run). */
  league: LeagueRow[] | null;
  streakGoal: StreakGoal | null;
  /** Migration 0005 is in: quest chests, streak repair / goal, monthly challenge, friends. */
  engagementReady: boolean;
};

type Summary = {
  profile: HomeProfile | null;
  activity: ActivityRow[];
  learned: number;
  due: number;
  progress: { lesson_slug: string; crowns: number }[];
  badges: string[];
  weak: { term: string; translation: string; times_wrong: number }[];
  wallet: { gems: number; xp_boost_until: string | null } | null;
  league: LeagueRow[];
  streak_goal: StreakGoal | null;
};

/**
 * Everything Home shows. One database call (home_summary, migration 0005); if that isn't there yet,
 * the separate queries Home used before, so the page still works.
 */
export async function loadHome(supabase: SupabaseClient): Promise<HomeData> {
  const since = addDays(new Date().toISOString().slice(0, 10), -ACTIVITY_DAYS);
  const { data, error } = await supabase.rpc("home_summary", { p_since: since });
  if (error || !data) return loadHomeSeparately(supabase, since);

  const summary = data as Summary;
  return {
    profile: summary.profile,
    activity: summary.activity,
    learned: summary.learned,
    due: summary.due,
    progress: summary.progress,
    badges: summary.badges,
    weak: summary.weak,
    gems: summary.wallet?.gems ?? 0,
    boostUntil: summary.wallet?.xp_boost_until ?? null,
    league: summary.league,
    streakGoal: summary.streak_goal,
    engagementReady: true,
  };
}

/** The pre-0005 way: ~9 queries in parallel. Gems and leagues need 0004; their reads fail quietly without it. */
async function loadHomeSeparately(supabase: SupabaseClient, since: string): Promise<HomeData> {
  const now = new Date().toISOString();
  const [profile, activity, learned, due, progress, badges, weak, wallet, league] = await Promise.all([
    supabase
      .from("profiles")
      .select("xp, daily_goal_xp, streak_freezes, hearts, hearts_at, spanish_variety, voice_rate, display_name")
      .maybeSingle(),
    supabase.from("daily_activity").select("day, xp, seconds, frozen").gte("day", since),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    supabase.from("user_words").select("*", { count: "exact", head: true }).lte("next_review", now),
    supabase.from("lesson_progress").select("lesson_slug, crowns"),
    supabase.from("user_badges").select("badge"),
    supabase
      .from("user_words")
      .select("term, translation, times_wrong")
      .gt("times_wrong", 0)
      .order("times_wrong", { ascending: false })
      .limit(WEAK_WORDS),
    supabase.from("wallets").select("gems, xp_boost_until").maybeSingle(),
    supabase.rpc("league_standings"),
  ]);

  return {
    profile: profile.data ? { ...(profile.data as Omit<HomeProfile, "onboarded">), onboarded: null } : null,
    activity: (activity.data ?? []) as ActivityRow[],
    learned: learned.count ?? 0,
    due: due.count ?? 0,
    progress: (progress.data ?? []) as HomeData["progress"],
    badges: (badges.data ?? []).map((b) => b.badge as string),
    weak: (weak.data ?? []) as HomeData["weak"],
    gems: wallet.error ? null : (wallet.data?.gems ?? 0),
    boostUntil: wallet.error ? null : (wallet.data?.xp_boost_until ?? null),
    league: league.error ? null : ((league.data ?? []) as LeagueRow[]),
    streakGoal: null,
    engagementReady: false,
  };
}
