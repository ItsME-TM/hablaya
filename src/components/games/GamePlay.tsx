"use client";
import { useEffect, useState } from "react";
import { gamePool, type GameId, type GameItem } from "@/lib/games";
import { loadPracticeQuick } from "@/lib/practiceStore";
import { DrillSkeleton } from "@/components/Skeletons";
import { GameClient } from "./GameClient";

/** Loads the learner's phrases, then the game. With no signal and no copy yet, it plays with the first lessons. */
export function GamePlay({ id }: { id: GameId }) {
  const [pool, setPool] = useState<GameItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadPracticeQuick().then((data) => {
      if (!cancelled) setPool(gamePool(data?.slugs ?? [], data?.words ?? []).items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return pool ? <GameClient id={id} pool={pool} /> : <DrillSkeleton />;
}
