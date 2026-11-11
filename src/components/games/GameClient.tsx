"use client";
import { gameById, type GameId, type GameItem } from "@/lib/games";
import { GameShell } from "./GameShell";
import { ChoiceGame } from "./ChoiceGame";
import { MemoryGame } from "./MemoryGame";
import { ScrambleGame } from "./ScrambleGame";
import { SpeakGame } from "./SpeakGame";
import { TrueFalseGame } from "./TrueFalseGame";

/** Picks the game component for an id and runs it inside the shared GameShell. */
export function GameClient({ id, pool }: { id: GameId; pool: GameItem[] }) {
  const game = gameById(id)!;
  return (
    <GameShell game={game} wordCount={pool.length}>
      {(api) => {
        switch (id) {
          case "rush":
            return <ChoiceGame pool={pool} api={api} mode="read" />;
          case "listen":
            return <ChoiceGame pool={pool} api={api} mode="listen" />;
          case "memory":
            return <MemoryGame pool={pool} api={api} />;
          case "scramble":
            return <ScrambleGame pool={pool} api={api} />;
          case "truefalse":
            return <TrueFalseGame pool={pool} api={api} />;
          case "speak":
            return <SpeakGame pool={pool} api={api} />;
        }
      }}
    </GameShell>
  );
}
