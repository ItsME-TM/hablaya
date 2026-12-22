import { GAMES } from "@/lib/games";
import { DuelsCard } from "@/components/DuelsCard";
import { GamesHub } from "@/components/games/GamesHub";
import { PhraseCount } from "@/components/games/PhraseCount";
import { OfflinePractice } from "@/components/OfflineLessons";

export default function GamesPage() {
  return (
    <div>
      <OfflinePractice />
      <h1 className="text-2xl font-bold">Games</h1>
      <p className="text-sm text-muted">{GAMES.length} quick games with your own phrases. Every game you finish earns XP and keeps your streak alive.</p>
      <PhraseCount />
      <DuelsCard />
      <GamesHub />
    </div>
  );
}
