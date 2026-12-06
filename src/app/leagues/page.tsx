import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { addDays, todayRef } from "@/lib/progress";
import { GEMS, LEAGUE_TIERS, leagueDaysLeft, leagueTier, leagueZone, weekStart, type LeagueZone } from "@/lib/rewards";
import { Lola } from "@/components/Lola";
import { Avatar } from "@/components/Avatar";
import { normalizeLook } from "@/lib/avatar";

export const dynamic = "force-dynamic";

type Standing = { place: number; name: string; xp: number; is_me: boolean; tier: number; week_start: string; my_moved: number };

const ZONE_STYLE: Record<LeagueZone, string> = {
  promote: "text-olive",
  stay: "",
  demote: "text-terra",
};

/** Weekly league: the learner's group this week (from league_standings), ranked by XP. */
export default async function LeaguesPage() {
  const { supabase } = await getUser();
  const [standings, { data: activity }, avatars] = await Promise.all([
    supabase.rpc("league_standings"),
    // The newest local day the browser recorded tells us the learner's "today" (the server only knows UTC).
    supabase.from("daily_activity").select("day").gte("day", addDays(new Date().toISOString().slice(0, 10), -10)),
    // Avatars by place (migration 0006); without it everyone shows the default look.
    supabase.rpc("league_avatars"),
  ]);
  const avatarRows = avatars.error ? [] : ((avatars.data ?? []) as { place: number; look: unknown }[]);
  const lookByPlace = new Map(avatarRows.map((a) => [a.place, normalizeLook(a.look)]));
  const today = todayRef((activity ?? []).map((r) => r.day as string));
  const thisWeek = weekStart(today);

  if (standings.error) {
    return (
      <Shell>
        <p className="card mt-4 p-4 text-sm text-muted">
          Leagues aren&apos;t set up yet: run <code>supabase/migrations/0004_gems_leagues.sql</code> in Supabase.
        </p>
      </Shell>
    );
  }

  const rows = (standings.data ?? []) as Standing[];
  const me = rows.find((r) => r.is_me);
  const isCurrent = !!me && me.week_start >= thisWeek;

  if (!me || !isCurrent) {
    return (
      <Shell>
        <TierLadder tier={me?.tier ?? 1} />
        <section className="card anim-pop mt-4 p-6 text-center">
          <Lola mood="thinking" size={88} className="mx-auto" />
          <h2 className="mt-3 text-xl font-bold">Join this week&apos;s league</h2>
          <p className="mt-1 text-muted">
            {me
              ? `Last time you finished #${me.place} in ${leagueTier(me.tier).name}. Earn any XP this week to jump back in.`
              : "Earn any XP (a lesson, a review, a chat) and you'll join a Bronze league with other learners."}
          </p>
          <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-6 py-2.5 font-semibold text-white">
            Start a lesson
          </Link>
        </section>
      </Shell>
    );
  }

  const tier = leagueTier(me.tier);
  const daysLeft = leagueDaysLeft(today);

  return (
    <Shell>
      <TierLadder tier={me.tier} />

      <section className="card anim-pop mt-4 p-4 text-center" style={{ borderColor: tier.color }}>
        <p className="text-4xl">{tier.emoji}</p>
        <h2 className="mt-1 text-xl font-bold">{tier.name} League</h2>
        <p className="text-sm text-muted">
          Top 3 move up (+{GEMS.leaguePromotion} 💎) · ends in {daysLeft} day{daysLeft === 1 ? "" : "s"}
        </p>
      </section>

      {me.my_moved !== 0 && (
        <p
          className={`anim-rise mt-3 rounded-2xl p-3 text-center text-sm font-semibold ${me.my_moved > 0 ? "bg-olive/15 text-olive" : "bg-terra/10 text-terra"}`}
        >
          {me.my_moved > 0
            ? `🎉 You were promoted to ${tier.name}! +${GEMS.leaguePromotion} 💎`
            : `You dropped to ${tier.name}. A good week puts you right back up.`}
        </p>
      )}

      <ol className="card mt-4 divide-y divide-line overflow-hidden">
        {rows.map((r, i) => {
          const zone = leagueZone(r.place, rows.length, r.tier);
          const prevZone = i > 0 ? leagueZone(rows[i - 1].place, rows.length, r.tier) : zone;
          return (
            <li key={`${r.place}-${r.name}`}>
              {i > 0 && zone !== prevZone && (
                <p className={`bg-line/50 px-4 py-1 text-center text-xs font-bold uppercase tracking-wide ${zone === "demote" ? "text-terra" : "text-olive"}`}>
                  {/* A line between zones: everything above it moves up, everything below it moves down. */}
                  {zone === "demote" ? "⬇ Demotion zone" : "⬆ Promotion zone"}
                </p>
              )}
              <div
                className={`anim-rise flex items-center gap-3 px-4 py-3 ${r.is_me ? "bg-sky/10 font-semibold" : ""}`}
                style={{ animationDelay: `${Math.min(i, 12) * 0.04}s` }}
              >
                <span className={`w-7 text-center font-bold tabular-nums ${ZONE_STYLE[zone]}`}>{r.place <= 3 ? ["🥇", "🥈", "🥉"][r.place - 1] : r.place}</span>
                <Avatar look={lookByPlace.get(r.place)} size={36} label={`${r.name}'s avatar`} />
                <span className="flex-1 truncate">
                  {r.name}
                  {r.is_me && <span className="ml-1 text-xs text-sky">(you)</span>}
                </span>
                <span className="tabular-nums text-muted">{r.xp} XP</span>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 1 && (
        <p className="mt-3 text-center text-sm text-muted">You&apos;re the first one here this week. Others join as they earn XP.</p>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Leagues</h1>
      <p className="text-sm text-muted">A new league every Monday. Earn XP to climb.</p>
      <Link href="/settings" className="mt-1 inline-block text-xs text-sky">
        Change the name others see ›
      </Link>
      {children}
    </div>
  );
}

/** All tiers in a row, the learner's one raised; locked ones faded. */
function TierLadder({ tier }: { tier: number }) {
  return (
    <ul className="no-scrollbar mt-4 flex justify-between gap-1 overflow-x-auto">
      {LEAGUE_TIERS.map((t, i) => {
        const level = i + 1;
        const current = level === tier;
        return (
          <li
            key={t.name}
            title={t.name}
            className={`flex h-11 min-w-11 items-center justify-center rounded-2xl text-2xl ${current ? "anim-bob bg-card shadow" : ""} ${level > tier ? "opacity-35 grayscale" : ""}`}
            style={current ? { outline: `2px solid ${t.color}` } : undefined}
          >
            {t.emoji}
          </li>
        );
      })}
    </ul>
  );
}
