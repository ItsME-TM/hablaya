import { getUser } from "@/lib/supabase/server";
import { GAMES, MIN_POOL } from "@/lib/games";
import { getGamePhraseCount } from "@/lib/gamePoolServer";
import { GamesHub } from "@/components/games/GamesHub";
import { Lola } from "@/components/Lola";

export default async function GamesPage() {
  const { supabase } = await getUser();
  const fromLessons = await getGamePhraseCount(supabase);

  return (
    <div>
      <h1 className="text-2xl font-bold">Games</h1>
      <p className="text-sm text-muted">{GAMES.length} quick games with your own phrases. Every game you finish earns XP and keeps your streak alive.</p>

      <div className="card mt-4 flex items-center gap-3 p-4">
        <Lola mood="smug" size={52} />
        <p className="text-sm">
          {fromLessons >= MIN_POOL
            ? `${fromLessons} phrases from your lessons, and the ones you miss come up more. Let's see if they stuck.`
            : `Playing with the first phrases on your path for now. Finish lessons and your own words join in, with the tricky ones coming up more.`}
        </p>
      </div>

      <GamesHub />
    </div>
  );
}
