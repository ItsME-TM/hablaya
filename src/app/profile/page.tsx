import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { loadMyLook } from "@/lib/avatarServer";
import { getUser } from "@/lib/supabase/server";
import { shownBadges } from "@/lib/badges";
import { levelInfo, longestStreak, petMood, streakFrom, todayRef, weeklyXp } from "@/lib/progress";
import { isMonthlyBadge, leagueTier, monthLabel } from "@/lib/rewards";
import { WeeklyXpChart } from "@/components/WeeklyXpChart";
import { PetCard } from "@/components/PetCard";
import { cosmeticById } from "@/lib/avatar";
import { CopyCode } from "@/components/CopyCode";

export const dynamic = "force-dynamic";

/** Height of the 3D hero on Profile (px). */
const HERO_HEIGHT = 260;
/** Same default as Home when the profile has no goal saved yet. */
const DEFAULT_DAILY_GOAL = 30;
/** Weeks of XP in the chart. */
const CHART_WEEKS = 12;
/** League weeks listed. */
const LEAGUE_HISTORY_WEEKS = 8;

/** The learner's profile: name, totals, weekly XP, league history, trophies, badges and friend code. */
export default async function ProfilePage() {
  const { supabase, user } = await getUser();
  const [profile, activity, learned, lessons, legendary, badges, leagues, friendCode, myLook] = await Promise.all([
    supabase.from("profiles").select("display_name, xp, created_at, daily_goal_xp").maybeSingle(),
    supabase.from("daily_activity").select("day, xp, frozen").order("day"),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    supabase.from("lesson_progress").select("lesson_slug, crowns").gt("crowns", 0).not("lesson_slug", "like", "story:%"),
    // Before migration 0004 there's no legendary column: the read fails and the count shows 0.
    supabase.from("lesson_progress").select("*", { count: "exact", head: true }).eq("legendary", true),
    supabase.from("user_badges").select("badge, earned_at"),
    supabase.from("league_members").select("week_start, tier, xp").order("week_start", { ascending: false }).limit(LEAGUE_HISTORY_WEEKS),
    supabase.rpc("my_friend_code"),
    loadMyLook(supabase),
  ]);

  const rows = (activity.data ?? []) as { day: string; xp: number; frozen: boolean }[];
  const days = rows.map((r) => r.day);
  const today = todayRef(days);
  const streak = streakFrom(days, today);
  const longest = Math.max(streak, longestStreak(days));
  const lessonRows = (lessons.data ?? []) as { lesson_slug: string; crowns: number }[];
  const crowns = lessonRows.reduce((sum, l) => sum + l.crowns, 0);
  const totalXp = profile.data?.xp ?? 0;
  const lvl = levelInfo(totalXp);
  const name = profile.data?.display_name?.trim() || "Learner";
  const joined = profile.data?.created_at
    ? new Date(profile.data.created_at).toLocaleDateString("en", { month: "long", year: "numeric" })
    : null;
  const earned = new Set((badges.data ?? []).map((b) => b.badge as string));
  const trophies = [...earned].filter(isMonthlyBadge).sort().reverse();
  const leagueWeeks = leagues.error ? [] : ((leagues.data ?? []) as { week_start: string; tier: number; xp: number }[]);
  const code = friendCode.error ? null : (friendCode.data as string | null);

  const stats = [
    { emoji: "🔥", value: streak, label: "day streak" },
    { emoji: "🏆", value: longest, label: "longest streak" },
    { emoji: "⚡", value: totalXp, label: "total XP" },
    { emoji: "📚", value: lessonRows.length, label: "lessons done" },
    { emoji: "🔤", value: learned.count ?? 0, label: "words learned" },
    { emoji: "👑", value: crowns, label: "crowns" },
    { emoji: "💜", value: legendary.error ? 0 : (legendary.count ?? 0), label: "legendary" },
    { emoji: "🏅", value: earned.size - trophies.length, label: "badges" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <Link href="/" className="text-muted">
          ← Home
        </Link>
        <Link href="/settings" className="text-sm text-muted">
          ⚙️ Settings
        </Link>
      </div>

      <section className="anim-pop mt-3 flex items-center gap-4">
        <Link href="/avatar" aria-label="Change your avatar" className="relative shrink-0">
          <Avatar look={myLook} size={80} label={`${name}'s avatar`} effect />
          <span className="absolute -bottom-1 -left-1 rounded-full bg-terra px-1.5 py-0.5 text-[10px] font-bold text-white">✏️ Edit</span>
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{name}</h1>
          <p className="text-sm text-muted">
            Level {lvl.level}
            {joined ? ` · joined ${joined}` : ""}
          </p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
        </div>
      </section>

      {/* The learner's 3D pet with today's mood (three.js loads only where a pet is shown). Without a model: 2D avatar. */}
      <PetCard
        heroId={myLook.hero}
        level={lvl.level}
        mood={petMood(rows.find((row) => row.day === today)?.xp ?? 0, profile.data?.daily_goal_xp ?? DEFAULT_DAILY_GOAL)}
        height={HERO_HEIGHT}
        title={cosmeticById(myLook.hero)?.title ?? "Hero"}
        dress={{
          gearRight: myLook.gearRight,
          gearLeft: myLook.gearLeft,
          back: myLook.back,
          tint: myLook.tint,
          headgear: myLook.headgear,
          cape: myLook.cape,
        }}
        fallback={<Avatar look={myLook} size={150} label={`${name}'s avatar`} effect />}
      />

      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s, i) => (
          <li key={s.label} className="card anim-rise p-3" style={{ animationDelay: `${i * 0.04}s` }}>
            <p className="text-xl font-bold">
              {s.emoji} {s.value}
            </p>
            <p className="text-xs text-muted">{s.label}</p>
          </li>
        ))}
      </ul>

      <section className="card mt-4 p-4">
        <h2 className="font-semibold">XP per week</h2>
        <p className="text-xs text-muted">Last {CHART_WEEKS} weeks</p>
        <div className="mt-3">
          <WeeklyXpChart weeks={weeklyXp(rows, today, CHART_WEEKS)} />
        </div>
        <Link href="/report" className="mt-3 inline-block text-sm font-semibold text-terra">
          Weekly report ›
        </Link>
      </section>

      {code && (
        <section className="card mt-4 flex items-center justify-between gap-3 p-4">
          <div>
            <h2 className="font-semibold">Your friend code</h2>
            <p className="text-sm text-muted">Share it so friends can add you.</p>
          </div>
          <CopyCode code={code} />
        </section>
      )}

      {leagueWeeks.length > 0 && (
        <section className="mt-4">
          <h2 className="font-semibold">League history</h2>
          <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            {leagueWeeks.map((w) => {
              const tier = leagueTier(w.tier);
              return (
                <li key={w.week_start} className="card shrink-0 px-3 py-2 text-center">
                  <p className="text-2xl">{tier.emoji}</p>
                  <p className="text-xs font-semibold">{tier.name}</p>
                  <p className="text-[10px] text-muted">{w.xp} XP</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {trophies.length > 0 && (
        <section className="mt-4">
          <h2 className="font-semibold">Monthly challenge trophies</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {trophies.map((t) => (
              <li key={t} className="rounded-full bg-saffron/25 px-3 py-1 text-sm font-semibold">
                🏅 {monthLabel(t.replace("monthly:", ""))}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-semibold">
          Badges <span className="text-sm font-normal text-muted">{earned.size - trophies.length}/{shownBadges(earned).length}</span>
        </h2>
        <ul className="mt-2 grid grid-cols-4 gap-2 md:grid-cols-6 lg:grid-cols-8">
          {shownBadges(earned).map((b) => {
            const has = earned.has(b.id);
            return (
              <li key={b.id} title={`${b.title}: ${b.desc}`} className={`card flex flex-col items-center p-2 text-center ${has ? "" : "opacity-35 grayscale"}`}>
                <span className="text-2xl">{b.emoji}</span>
                <span className="mt-1 text-[10px] leading-tight text-muted">{b.title}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <Link href="/ranks" className="more-link card mt-6 flex items-center gap-3 p-4">
        <span className="text-3xl">🏅</span>
        <div className="flex-1">
          <p className="font-semibold">Rank board</p>
          <p className="text-sm text-muted">See everyone&apos;s profile, models and collection</p>
        </div>
        <span className="more-arrow text-muted">›</span>
      </Link>

      <Link href="/friends" className="more-link card mt-3 flex items-center gap-3 p-4">
        <span className="text-3xl">👯</span>
        <div className="flex-1">
          <p className="font-semibold">Friends</p>
          <p className="text-sm text-muted">Streaks, weekly XP and friend quests</p>
        </div>
        <span className="more-arrow text-muted">›</span>
      </Link>
    </div>
  );
}
