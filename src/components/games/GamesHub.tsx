"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GAMES, GAME_SKILLS, gameOfTheDay, type GameInfo } from "@/lib/games";
import { localDay } from "@/lib/progress";
import { pick } from "@/lib/exercises";
import { BestScore } from "./BestScore";

const ALL_SKILLS = "All";

/**
 * The games list: today's featured game, a filter by skill and a "Quick play" button that starts a random game.
 * Client-side so "today" is the learner's own day.
 */
export function GamesHub() {
  const router = useRouter();
  const [skill, setSkill] = useState(ALL_SKILLS);
  const [featured, setFeatured] = useState<GameInfo | null>(null);

  // Picked after mount: the server doesn't know the learner's local day.
  useEffect(() => setFeatured(gameOfTheDay(localDay())), []);

  const shown = skill === ALL_SKILLS ? GAMES : GAMES.filter((g) => g.skill === skill);

  return (
    <>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
        {featured ? (
          <Link
            href={`/games/${featured.id}`}
            className="card btn-3d anim-pop flex items-center gap-4 overflow-hidden p-0"
          >
            <span className="flex h-full min-h-24 w-24 shrink-0 items-center justify-center text-5xl" style={{ background: featured.color }}>
              {featured.emoji}
            </span>
            <span className="flex-1 py-3 pr-3">
              <span className="block text-xs font-bold uppercase tracking-wide text-terra">⭐ Game of the day</span>
              <span className="block text-lg font-bold">{featured.title}</span>
              <span className="block text-sm text-muted">{featured.blurb}</span>
            </span>
          </Link>
        ) : (
          <div className="card skeleton min-h-24" />
        )}
        <button
          onClick={() => router.push(`/games/${pick(GAMES).id}`)}
          className="btn-3d flex items-center justify-center gap-2 rounded-3xl bg-terra px-6 py-4 text-lg font-bold text-white"
        >
          🎲 Quick play
        </button>
      </div>

      <div className="no-scrollbar -mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1">
        {[ALL_SKILLS, ...GAME_SKILLS].map((s) => (
          <button
            key={s}
            onClick={() => setSkill(s)}
            aria-pressed={skill === s}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              skill === s ? "border-terra bg-terra text-white" : "border-line bg-card text-muted"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {shown.map((g) => (
          <li key={g.id}>
            <Link
              href={`/games/${g.id}`}
              className="card btn-3d flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-0.5"
            >
              <span className="relative flex h-24 items-center justify-center text-5xl md:h-28" style={{ background: g.color }}>
                {g.emoji}
                {featured?.id === g.id && (
                  <span className="absolute right-2 top-2 rounded-full bg-card px-2 py-0.5 text-xs font-bold text-terra">⭐ Today</span>
                )}
              </span>
              <span className="flex flex-1 flex-col p-3 md:p-4">
                <span className="font-bold">{g.title}</span>
                <span className="mt-1 hidden flex-1 text-sm text-muted sm:block">{g.blurb}</span>
                <span className="mt-2 flex items-center justify-between text-xs font-semibold">
                  <span className="rounded-full bg-line/70 px-2 py-0.5 text-muted">{g.skill}</span>
                  <BestScore id={g.id} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
