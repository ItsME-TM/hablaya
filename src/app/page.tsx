import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { LESSONS, UNITS } from "@/data/lessons";
import { BADGES } from "@/lib/badges";
import { addDays, lastWeek, levelInfo, streakFrom, todayRef } from "@/lib/progress";
import { LolaRoast } from "@/components/LolaRoast";
import { PrefsSync, SnapshotSync } from "@/components/PrefsSync";
import { CountUp } from "@/components/CountUp";
import { DailyQuests } from "@/components/DailyQuests";
import { SpeakButton } from "@/components/SpeakButton";
import { wordOfTheDay } from "@/lib/daily";
import { StreakSheet } from "@/components/StreakSheet";
import { HeartsSheet } from "@/components/HeartsSheet";
import { boostMinutesLeft, leagueTier, weekStart } from "@/lib/rewards";

export default async function Home() {
  const { supabase, user } = await getUser();
  const now = new Date().toISOString();
  const since = addDays(new Date().toISOString().slice(0, 10), -120);

  const [{ data: profile }, { data: activity }, { count: learned }, { count: due }, { data: progress }, { data: badges }, { data: weak }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("xp, daily_goal_xp, streak_freezes, hearts, hearts_at, spanish_variety, voice_rate")
        .maybeSingle(),
      supabase.from("daily_activity").select("day, xp, seconds, frozen").gte("day", since),
      supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
      supabase.from("user_words").select("*", { count: "exact", head: true }).lte("next_review", now),
      supabase.from("lesson_progress").select("lesson_slug, crowns"),
      supabase.from("user_badges").select("badge"),
      supabase.from("user_words").select("term, translation, times_wrong").gt("times_wrong", 0).order("times_wrong", { ascending: false }).limit(5),
    ]);
  // Gems and leagues come from migration 0004; before it runs both reads fail and those bits stay hidden.
  const [wallet, standings] = await Promise.all([
    supabase.from("wallets").select("gems, xp_boost_until").maybeSingle(),
    supabase.rpc("league_standings"),
  ]);
  const gems = wallet.error ? null : (wallet.data?.gems ?? 0);
  const boostLeft = wallet.error ? 0 : boostMinutesLeft(wallet.data?.xp_boost_until ?? null);
  const leagueRows = standings.error ? null : ((standings.data ?? []) as { place: number; xp: number; is_me: boolean; tier: number; week_start: string }[]);

  const rows = (activity ?? []) as { day: string; xp: number; seconds: number; frozen: boolean }[];
  const today = todayRef(rows.map((r) => r.day));
  const streak = streakFrom(rows.map((r) => r.day), today);
  const week = lastWeek(rows, today);
  const todayXp = rows.find((r) => r.day === today)?.xp ?? 0;
  const goal = profile?.daily_goal_xp ?? 30;
  const weekMinutes = Math.round(rows.filter((r) => r.day > addDays(today, -7)).reduce((s, r) => s + r.seconds, 0) / 60);
  const lvl = levelInfo(profile?.xp ?? 0);
  const myLeague = leagueRows?.find((r) => r.is_me && r.week_start >= weekStart(today)) ?? null;
  const earned = new Set((badges ?? []).map((b) => b.badge as string));

  const done = new Set((progress ?? []).filter((p) => p.crowns > 0).map((p) => p.lesson_slug as string));
  const nextSlug = UNITS.flatMap((u) => u.slugs).find((s) => !done.has(s));
  const nextLesson = LESSONS.find((l) => l.slug === nextSlug);
  // Word of the day: from the units the learner has reached so far (up to the one they're in).
  const reached = UNITS.findIndex((u) => nextSlug !== undefined && u.slugs.includes(nextSlug));
  const reachedSlugs = new Set(UNITS.slice(0, reached < 0 ? UNITS.length : reached + 1).flatMap((u) => u.slugs));
  const word = wordOfTheDay(today, LESSONS.filter((l) => reachedSlugs.has(l.slug)).flatMap((l) => l.items));

  return (
    <div>
      {profile && <PrefsSync lang={profile.spanish_variety} rate={profile.voice_rate} />}
      <SnapshotSync days={rows} xp={profile?.xp ?? undefined} goal={goal} />

      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">¡Hola! · Level {lvl.level}</p>
          <h1 className="text-2xl font-bold">Vamos a hablar</h1>
        </div>
        <div className="flex items-center gap-2">
          <StreakSheet streak={streak} todayActive={todayXp > 0} freezes={profile?.streak_freezes ?? 0} today={today} rows={rows} />
          <HeartsSheet hearts={profile?.hearts ?? 5} heartsAt={profile?.hearts_at ?? now} due={due ?? 0} gems={gems} />
          {gems !== null && (
            <Link href="/shop" aria-label={`${gems} gems. Open the shop`} className="rounded-full bg-lavender/15 px-3 py-1.5 text-sm font-bold text-lavender">
              💎 {gems}
            </Link>
          )}
          <Link href="/settings" aria-label="Settings" className="rounded-full p-1.5 text-xl">
            ⚙️
          </Link>
        </div>
      </header>

      {boostLeft > 0 && (
        <Link href="/learn" className="anim-pop mt-4 flex items-center justify-between rounded-2xl bg-saffron/25 px-4 py-2.5 text-sm font-semibold">
          <span>⚡ Double XP is on · {boostLeft} min left</span>
          <span className="text-muted">Use it ›</span>
        </Link>
      )}

      {/* Daily goal + main call to action: stacked on phones, side by side on wider screens. */}
      <div className="md:mt-5 md:grid md:grid-cols-2 md:gap-4">
        {/* Daily goal + level */}
        <section className="card mt-5 flex items-center gap-4 p-4 md:mt-0">
          <GoalRing value={todayXp} goal={goal} />
          <div className="flex-1">
            <p className="font-semibold">{todayXp >= goal ? "Daily goal done! 🎉" : "Daily goal"}</p>
            <p className="text-sm text-muted">
              <CountUp value={Math.min(todayXp, goal)} /> / {goal} XP today
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-saffron transition-all duration-700" style={{ width: `${lvl.pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">
              {lvl.into} / {lvl.needed} XP to level {lvl.level + 1}
            </p>
          </div>
        </section>

        {/* Main call to action */}
        <Link
          href={nextLesson ? `/learn/${nextLesson.slug}` : (due ?? 0) > 0 ? "/review" : "/learn"}
          prefetch
          className="btn-3d mt-4 flex items-center justify-between rounded-[1.25rem] bg-terra p-5 text-white md:mt-0"
        >
          <div>
            <p className="text-lg font-bold">{nextLesson ? "Continue" : "Keep practising"}</p>
            <p className="text-sm opacity-90">{nextLesson ? `${nextLesson.emoji} ${nextLesson.title}` : "All starter lessons done. ¡Olé!"}</p>
          </div>
          <span className="text-3xl">▶</span>
        </Link>
      </div>

      {/* Streak week */}
      <section className="card mt-4 p-4">
        <div className="flex items-center justify-between">
          <p className="font-semibold">
            {streak > 0 ? `${streak}-day streak` : "Start a streak today"}
          </p>
          <p className="text-xs text-muted">❄️ {profile?.streak_freezes ?? 0} freeze{profile?.streak_freezes === 1 ? "" : "s"}</p>
        </div>
        <ul className="mt-3 flex justify-between">
          {week.map((d) => (
            <li key={d.day} className="flex flex-col items-center gap-1">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-base ${
                  d.state === "active" ? "bg-saffron/30" : d.state === "frozen" ? "bg-sky/20" : "bg-line"
                } ${d.isToday ? "ring-2 ring-terra" : ""}`}
              >
                {d.state === "active" ? "🔥" : d.state === "frozen" ? "❄️" : ""}
              </span>
              <span className={`text-xs ${d.isToday ? "font-bold text-terra" : "text-muted"}`}>{d.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {leagueRows && (
        <Link href="/leagues" className="card mt-4 flex items-center gap-3 p-4">
          <span className="text-3xl">{myLeague ? leagueTier(myLeague.tier).emoji : "🏆"}</span>
          <div className="flex-1">
            <p className="font-semibold">{myLeague ? `${leagueTier(myLeague.tier).name} League` : "Weekly league"}</p>
            <p className="text-sm text-muted">
              {myLeague
                ? `#${myLeague.place} of ${leagueRows.length} · ${myLeague.xp} XP this week`
                : "Earn XP to join this week's league"}
            </p>
          </div>
          <span className="text-muted">›</span>
        </Link>
      )}

      <DailyQuests />

      {word && (
        <section className="card mt-4 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">✨ Phrase of the day</p>
          <SpeakButton es={word.es} en={word.en} className="mt-2 text-lg" />
        </section>
      )}

      <LolaRoast />

      <section className="mt-4 grid grid-cols-3 gap-3">
        <Link href="/words" className="card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={learned ?? 0} />
          </p>
          <p className="text-xs text-muted">Words learned ›</p>
        </Link>
        <Link href="/review" className="card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={due ?? 0} />
          </p>
          <p className="text-xs text-muted">Due to review</p>
        </Link>
        <div className="card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={weekMinutes} />
          </p>
          <p className="text-xs text-muted">Minutes this week</p>
        </div>
      </section>

      <section className="mt-4 grid gap-3 md:grid-cols-2">
        {(due ?? 0) > 0 && (
          <Link href="/review" className="card flex items-center justify-between p-5">
            <div>
              <p className="text-lg font-semibold">Review {due} phrase{due === 1 ? "" : "s"}</p>
              <p className="text-sm text-muted">Keep them from slipping away · earns a ❤️</p>
            </div>
            <span className="text-3xl">🔁</span>
          </Link>
        )}
        <Link href="/talk" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Talk with Profe Lola</p>
            <p className="text-sm text-muted">Role-play out loud · +5 XP per reply</p>
          </div>
          <span className="text-3xl">💬</span>
        </Link>
        <Link href="/games" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Play a game</p>
            <p className="text-sm text-muted">Word Rush, Memory Match & more · +5 XP</p>
          </div>
          <span className="text-3xl">🎮</span>
        </Link>
        <Link href="/stories" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Stories</p>
            <p className="text-sm text-muted">Read, listen, answer</p>
          </div>
          <span className="text-3xl">📖</span>
        </Link>
      </section>

      <section className="mt-6">
        <h2 className="font-semibold">
          Badges <span className="text-sm font-normal text-muted">{earned.size}/{BADGES.length}</span>
        </h2>
        <ul className="mt-2 grid grid-cols-4 gap-2 md:grid-cols-6 lg:grid-cols-8">
          {BADGES.map((b) => {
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

      {weak && weak.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">Needs work</h2>
          <ul className="card mt-2 divide-y divide-line">
            {weak.map((w) => (
              <li key={w.term} className="flex justify-between px-4 py-3 text-sm">
                <span className="font-medium">{w.term}</span>
                <span className="text-muted">{w.translation}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!user && <p className="mt-6 text-sm text-muted">Not signed in.</p>}
    </div>
  );
}

function GoalRing({ value, goal }: { value: number; goal: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, goal ? value / goal : 0);
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" aria-label={`${value} of ${goal} XP`}>
      <circle cx="34" cy="34" r={r} fill="none" stroke="var(--color-line)" strokeWidth="8" />
      <circle
        cx="34"
        cy="34"
        r={r}
        fill="none"
        stroke={pct >= 1 ? "var(--color-olive)" : "var(--color-saffron)"}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 34 34)"
        style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
      />
      <text x="34" y="39" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">
        {pct >= 1 ? "✓" : `${Math.round(pct * 100)}%`}
      </text>
    </svg>
  );
}
