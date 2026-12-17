import { notFound } from "next/navigation";
import { getClient } from "@/lib/supabase/server";
import { gameById } from "@/lib/games";
import { getGamePool } from "@/lib/gamePoolServer";
import { GameClient } from "@/components/games/GameClient";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const game = gameById(id);
  if (!game) notFound();
  const supabase = await getClient();
  const { items } = await getGamePool(supabase);
  return <GameClient id={game.id} pool={items} />;
}
