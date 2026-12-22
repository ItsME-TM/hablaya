import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/jobRuns";
import { loadHome } from "@/lib/homeData";
import { LESSONS, UNITS } from "@/data/lessons";
import { shownBadges } from "@/lib/badges";
import { TALK_ENABLED } from "@/lib/features";
import { GAMES } from "@/lib/games";
import { addDays, countLabel, lastWeek, levelInfo, petMood, streakFrom, todayRef } from "@/lib/progress";
import { LolaRoast } from "@/components/LolaRoast";
import { PrefsSync, SnapshotSync } from "@/components/PrefsSync";
import { CountUp } from "@/components/CountUp";
import { DailyQuests } from "@/components/DailyQuests";
import { SpeakButton } from "@/components/SpeakButton";
import { wordOfTheDay } from "@/lib/daily";
import { StreakSheet } from "@/components/StreakSheet";
import { HeartsSheet } from "@/components/HeartsSheet";
import { boostMinutesLeft, isMonthlyBadge, leagueTier, monthKey, monthXp, monthlyBadgeId, weekStart } from "@/lib/rewards";
import { StreakRepair } from "@/components/StreakTools";
import { MonthlyChallenge } from "@/components/MonthlyChallenge";
import { LeagueResult } from "@/components/LeagueResult";
import { Avatar } from "@/components/Avatar";
import { loadMyLook } from "@/lib/avatarServer";
import { PetCard } from "@/components/PetCard";
import { cosmeticById } from "@/lib/avatar";

/** Height of the pet card on Home (smaller than on Profile: Home has a lot to show). */
const HOME_PET_HEIGHT = 200;

export default async function Home() {
  const { supabase, user } = await getUser();
  const now = new Date().toISOString();
  // One database call when migration 0005 is in (home_summary); the separate queries before that.
  const [home, myLook] = await Promise.all([loadHome(supabase), loadMyLook(supabase)]);
  const { profile, learned, due, progress, weak, gems, streakGoal, engagementReady } = home;
  // New learners set up first (only known once migration 0005 is in: before that onboarded is null).
  if (profile?.onboarded === false) redirect("/welcome");

  const boostLeft = boostMinutesLeft(home.boostUntil);
  const leagueRows = home.league;
  const rows = home.activity;
  const today = todayRef(rows.map((r) => r.day));
  const streak = streakFrom(rows.map((r) => r.day), today);
  const week = lastWeek(rows, today);
  const todayXp = rows.find((r) => r.day === today)?.xp ?? 0;
  const goal = profile?.daily_goal_xp ?? 30;
  const weekMinutes = Math.round(rows.filter((r) => r.day > addDays(today, -7)).reduce((s, r) => s + r.seconds, 0) / 60);
  const lvl = levelInfo(profile?.xp ?? 0);
  const myLeague = leagueRows?.find((r) => r.is_me && r.week_start >= weekStart(today)) ?? null;
  const earned = new Set(home.badges);
  const month = monthKey(today);

  const done = new Set(progress.filter((p) => p.crowns > 0).map((p) => p.lesson_slug));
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

      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted">¡Hola! · Level {lvl.level}</p>
          <h1 className="text-[min(1.25rem,5.2vw)] font-bold leading-tight sm:text-2xl">Vamos a hablar</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <StreakSheet
            streak={streak}
            todayActive={todayXp > 0}
            freezes={profile?.streak_freezes ?? 0}
            today={today}
            rows={rows}
            goal={streakGoal}
            goalsReady={engagementReady}
            gems={gems}
          />
          <HeartsSheet hearts={profile?.hearts ?? 5} heartsAt={profile?.hearts_at ?? now} due={due} gems={gems} />
          {gems !== null && (
            <Link href="/shop" aria-label={`${gems} gems. Open the shop`} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold leading-none sm:text-sm bg-lavender/15 text-lavender">
              <span aria-hidden>💎</span>
              {countLabel(gems)}
            </Link>
          )}
          {isAdminEmail(user?.email) && (
            <Link href="/admin/runs" className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-bold leading-none text-paper sm:text-sm">
              Admin
            </Link>
          )}
          <Link href="/profile" aria-label="Your profile" className="rounded-full">
            <Avatar look={myLook} size={34} label="Your profile" />
          </Link>
        </div>
      </header>

      {engagementReady && (
        <StreakRepair days={rows.map((r) => r.day)} freezes={profile?.streak_freezes ?? 0} gems={gems} className="anim-pop mt-4" />
      )}
      {myLeague && <LeagueResult week={myLeague.week_start} tier={myLeague.tier} moved={myLeague.my_moved} />}

      {boostLeft > 0 && (
        <Link href="/learn" className="more-link anim-pop mt-4 flex items-center justify-between rounded-2xl bg-saffron/25 px-4 py-2.5 text-sm font-semibold">
          <span>⚡ Double XP is on · {boostLeft} min left</span>
          <span className="text-muted">
            Use it <span className="more-arrow">›</span>
          </span>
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
          className="more-link btn-3d mt-4 flex items-center justify-between rounded-[1.25rem] bg-terra p-5 text-white md:mt-0"
        >
          <div>
            <p className="text-lg font-bold">{nextLesson ? "Continue" : "Keep practising"}</p>
            <p className="text-sm opacity-90">{nextLesson ? `${nextLesson.emoji} ${nextLesson.title}` : "All starter lessons done. ¡Olé!"}</p>
          </div>
          <span className="more-arrow text-3xl">▶</span>
        </Link>
      </div>

      {/* The learner's 3D pet and today's mood (hidden when they have no 3D hero). */}
      <PetCard
        heroId={myLook.hero}
        level={lvl.level}
        mood={petMood(todayXp, goal)}
        height={HOME_PET_HEIGHT}
        title={cosmeticById(myLook.hero)?.title ?? "Your pet"}
        dress={{ gearRight: myLook.gearRight, gearLeft: myLook.gearLeft, back: myLook.back, tint: myLook.tint, headgear: myLook.headgear, cape: myLook.cape }}
      />

      {/* Streak week */}
      <section className="card mt-4 p-4">
        <div className="flex items-center justify-between">
          <p className="font-semibold">
            {streak > 0 ? `${streak}-day streak` : "Start a streak today"}
          </p>
          <p className="text-xs text-muted">❄️ {countLabel(profile?.streak_freezes ?? 0)} freeze{profile?.streak_freezes === 1 ? "" : "s"}</p>
        </div>
        <ul className="mt-3 flex justify-between">
          {week.map((d) => (
            <li key={d.day} className="flex flex-col items-center gap-1">
              <span
                className={`flex size-[min(2.25rem,10vw)] items-center justify-center rounded-full text-base ${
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
        <Link href="/leagues" className="more-link card mt-4 flex items-center gap-3 p-4">
          <span className="text-3xl">{myLeague ? leagueTier(myLeague.tier).emoji : "🏆"}</span>
          <div className="flex-1">
            <p className="font-semibold">{myLeague ? `${leagueTier(myLeague.tier).name} League` : "Weekly league"}</p>
            <p className="text-sm text-muted">
              {myLeague
                ? `#${myLeague.place} of ${leagueRows.length} · ${myLeague.xp} XP this week`
                : "Earn XP to join this week's league"}
            </p>
          </div>
          <span className="more-arrow text-muted">›</span>
        </Link>
      )}

      <Link href="/ranks" className="more-link card mt-4 flex items-center gap-3 p-4">
        <span className="text-3xl">🏅</span>
        <div className="flex-1">
          <p className="font-semibold">Rank board</p>
          <p className="text-sm text-muted">See everyone&apos;s profile, models and collection</p>
        </div>
        <span className="more-arrow text-muted">›</span>
      </Link>

      <DailyQuests chestReady={engagementReady} />

      {engagementReady && (
        <MonthlyChallenge month={month} xp={monthXp(rows, today)} claimed={earned.has(monthlyBadgeId(month))} />
      )}

      {word && (
        <section className="card mt-4 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">✨ Phrase of the day</p>
          <SpeakButton es={word.es} en={word.en} className="mt-2 text-lg" />
        </section>
      )}

      <LolaRoast />

      <section className="mt-4 grid grid-cols-3 gap-3">
        <Link href="/words" className="more-link card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={learned ?? 0} />
          </p>
          <p className="text-xs text-muted">
            Words learned <span className="more-arrow">›</span>
          </p>
        </Link>
        <Link href="/review" className="card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={due ?? 0} />
          </p>
          <p className="text-xs text-muted">Due to review</p>
        </Link>
        <Link href="/report" className="more-link card p-3 text-center">
          <p className="text-2xl font-bold">
            <CountUp value={weekMinutes} />
          </p>
          <p className="text-xs text-muted">
            Minutes this week <span className="more-arrow">›</span>
          </p>
        </Link>
      </section>

      <section className="mt-4">
        <Link href="/report" className="more-link card flex items-center gap-3 p-4">
          <span className="text-3xl">📊</span>
          <div className="flex-1">
            <p className="font-semibold">Weekly report</p>
            <p className="text-sm text-muted">Your progress, weakest words and what to practise next</p>
          </div>
          <span className="more-arrow text-muted">›</span>
        </Link>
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
        {TALK_ENABLED && (
          <Link href="/talk" className="card flex items-center justify-between p-5">
            <div>
              <p className="text-lg font-semibold">Talk with Profe Lola</p>
              <p className="text-sm text-muted">Role-play out loud · +5 XP per reply</p>
            </div>
            <span className="text-3xl">💬</span>
          </Link>
        )}
        <Link href="/games" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Play a game</p>
            <p className="text-sm text-muted">{GAMES.length} games: Word Rain, Piñata, Memory Match & more · +5 XP</p>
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
        <Link href="/review/audio" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Hands-free review</p>
            <p className="text-sm text-muted">Lola asks, you answer out loud. No tapping.</p>
          </div>
          <span className="text-3xl">🎧</span>
        </Link>
        <Link href="/method" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">My learning method</p>
            <p className="text-sm text-muted">Ask why · explain it · use it · connect it</p>
          </div>
          <span className="text-3xl">🧠</span>
        </Link>
        <Link href="/avatar" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Wardrobe</p>
            <p className="text-sm text-muted">Spend 💎 on 3D heroes, creatures, wings, gear & effects</p>
          </div>
          <Avatar look={myLook} size={44} label="Your avatar" />
        </Link>
        <Link href="/friends" className="card flex items-center justify-between p-5">
          <div>
            <p className="text-lg font-semibold">Friends</p>
            <p className="text-sm text-muted">Add friends with a code · friend quests</p>
          </div>
          <span className="text-3xl">👯</span>
        </Link>
      </section>

      <section className="mt-6">
        <h2 className="font-semibold">
          Badges <span className="text-sm font-normal text-muted">{[...earned].filter((b) => !isMonthlyBadge(b)).length}/{shownBadges(earned).length}</span>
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

      {weak && weak.length > 0 && (
        <section className="mt-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Needs work</h2>
            <Link href="/review/mistakes" className="more-link text-sm font-semibold text-terra">
              🩹 Practise these <span className="more-arrow">›</span>
            </Link>
          </div>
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
