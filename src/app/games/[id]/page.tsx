import { notFound } from "next/navigation";
import { GAMES, gameById } from "@/lib/games";
import { GamePlay } from "@/components/games/GamePlay";

/** One page per game, built once; the learner's phrases load in the browser (GamePlay), so games work offline too. */
export const dynamicParams = false;

export function generateStaticParams() {
  return GAMES.map(({ id }) => ({ id }));
}

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const game = gameById((await params).id);
  if (!game) notFound();
  return <GamePlay id={game.id} />;
}
