import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ModelShowcase } from "@/components/ModelShowcase";
import { PieceThumb } from "@/components/PieceThumb";
import { RARITY_INFO, normalizeLook } from "@/lib/avatar";
import { shownBadges } from "@/lib/badges";
import { PIECES_FOR_SALE, boughtLabel, collectionValue, gearOf, medal, modelsOf, ownedPieces, type PublicProfile } from "@/lib/players";
import { levelInfo } from "@/lib/progress";
import { isMonthlyBadge, leagueTier, monthLabel } from "@/lib/rewards";
import { getClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Purchases listed under "Latest purchases". */
const LATEST_COUNT = 5;

/** A learner's public page: their 3D models, newest purchases, collection, numbers and badges. Any signed-in learner can open it. */
export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await getClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase.rpc("public_profile", { p_player: id, p_today: today });
  if (error) {
    return (
      <div>
        <BackLink />
        <p className="card mt-4 p-4 text-sm text-muted">This profile couldn&apos;t be loaded. Try again in a moment.</p>
      </div>
    );
  }
  const player = data as PublicProfile | null;
  if (!player) notFound();

  const look = normalizeLook(player.look);
  const level = levelInfo(player.xp).level;
  const pieces = ownedPieces(player.items);
  const gear = gearOf(pieces);
  const earned = new Set(player.badges);
  const badges = shownBadges(earned).filter((badge) => earned.has(badge.id));
  const trophies = player.badges.filter(isMonthlyBadge).sort().reverse();
  const tier = player.league_tier ? leagueTier(player.league_tier) : null;

  const stats = [
    { emoji: "🔥", value: player.streak, label: "day streak" },
    { emoji: "🏆", value: player.longest_streak, label: "longest streak" },
    { emoji: "⚡", value: player.xp, label: "total XP" },
    { emoji: "📅", value: player.week_xp, label: "XP this week" },
    { emoji: "📚", value: player.lessons, label: "lessons done" },
    { emoji: "🔤", value: player.words, label: "words learned" },
    { emoji: "👑", value: player.crowns, label: "crowns" },
    { emoji: "💜", value: player.legendary, label: "legendary" },
  ];

  return (
    <div>
      <BackLink />

      <section className="anim-pop mt-3 flex items-center gap-4">
        <Avatar look={look} size={84} label={`${player.name}'s avatar`} effect />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{player.name}</h1>
          <p className="text-sm text-muted">
            Level {level} · joined {monthLabel(player.joined)}
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-bold">
            <li className="rounded-full bg-saffron/25 px-2.5 py-1">
              {player.rank <= 3 ? `${medal(player.rank)} ` : ""}#{player.rank} of {player.total}
            </li>
            {tier && (
              <li className="rounded-full bg-line px-2.5 py-1">
                {tier.emoji} {tier.name}
              </li>
            )}
            {player.is_friend && <li className="rounded-full bg-olive/15 px-2.5 py-1 text-olive">🤝 Friend</li>}
          </ul>
        </div>
      </section>
      {player.is_me && (
        <p className="mt-3 rounded-2xl bg-sky/10 px-4 py-2.5 text-sm">
          {player.hidden ? "Your profile is hidden: only your friends can see this page." : "This is how others see you."}{" "}
          <Link href="/avatar" className="font-semibold text-terra">
            Change your look ›
          </Link>
        </p>
      )}

      <ModelShowcase name={player.name} look={look} models={modelsOf(look, pieces)} level={level} />

      {pieces.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">Latest purchases</h2>
          <ul className="card mt-2 divide-y divide-line">
            {pieces.slice(0, LATEST_COUNT).map(({ item, boughtOn }) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <PieceThumb item={item} look={look} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{item.title}</p>
                  <p className="text-xs text-muted">{boughtLabel(boughtOn, today)}</p>
                </div>
                <div className="shrink-0 text-right text-xs">
                  <p className="font-bold" style={{ color: RARITY_INFO[item.rarity].color }}>
                    {RARITY_INFO[item.rarity].label}
                  </p>
                  <p className="tabular-nums text-muted">💎 {item.price}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-semibold">
          Collection{" "}
          <span className="text-sm font-normal text-muted">
            {pieces.length}/{PIECES_FOR_SALE} · 💎 {collectionValue(pieces).toLocaleString("en")}
          </span>
        </h2>
        {gear.length === 0 ? (
          <p className="card mt-2 p-4 text-sm text-muted">{pieces.length ? "Only models so far, no gear or effects." : "Nothing bought yet."}</p>
        ) : (
          <ul className="card mt-2 grid grid-cols-4 gap-x-2 gap-y-4 p-4 sm:grid-cols-6">
            {gear.map((item) => (
              <li key={item.id} className="flex flex-col items-center text-center">
                <PieceThumb item={item} look={look} size={52} />
                <span className="mt-1 text-[11px] leading-tight">{item.title}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label} className="card p-3">
            <p className="text-xl font-bold">
              {stat.emoji} {stat.value.toLocaleString("en")}
            </p>
            <p className="text-xs text-muted">{stat.label}</p>
          </li>
        ))}
      </ul>

      {(badges.length > 0 || trophies.length > 0) && (
        <section className="mt-6">
          <h2 className="font-semibold">Badges</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {badges.map((badge) => (
              <li key={badge.id} title={badge.desc} className="card flex items-center gap-1.5 px-3 py-1.5 text-sm">
                <span>{badge.emoji}</span> {badge.title}
              </li>
            ))}
            {trophies.map((trophy) => (
              <li key={trophy} className="rounded-full bg-saffron/25 px-3 py-1.5 text-sm font-semibold">
                🏅 {monthLabel(trophy.replace("monthly:", ""))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/ranks" className="text-muted">
      ← Rank board
    </Link>
  );
}
