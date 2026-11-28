import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { GAMES, MIN_POOL } from "@/lib/games";
import { getGamePhraseCount } from "@/lib/gamePoolServer";
import { BestScore } from "@/components/games/BestScore";
import { Lola } from "@/components/Lola";

export default async function GamesPage() {
  const { supabase } = await getUser();
  const fromLessons = await getGamePhraseCount(supabase);

  return (
    <div>
      <h1 className="text-2xl font-bold">Games</h1>
      <p className="text-sm text-muted">Quick games with your own phrases. Every game you finish earns XP and keeps your streak alive.</p>

      <div className="card mt-4 flex items-center gap-3 p-4">
        <Lola mood="smug" size={52} />
        <p className="text-sm">
          {fromLessons >= MIN_POOL
            ? `${fromLessons} phrases from your lessons, and the ones you miss come up more. Let's see if they stuck.`
            : `Playing with the first phrases on your path for now. Finish lessons and your own words join in, with the tricky ones coming up more.`}
        </p>
      </div>

      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {GAMES.map((g) => (
          <li key={g.id}>
            <Link
              href={`/games/${g.id}`}
              className="card btn-3d flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-0.5"
            >
              <span className="flex h-24 items-center justify-center text-5xl md:h-28" style={{ background: g.color }}>
                {g.emoji}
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
    </div>
  );
}
