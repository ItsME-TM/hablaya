"use client";
import { gameById, type GameId, type GameItem } from "@/lib/games";
import { GameShell } from "./GameShell";
import { ChoiceGame } from "./ChoiceGame";
import { MemoryGame } from "./MemoryGame";
import { ScrambleGame } from "./ScrambleGame";
import { SpeakGame } from "./SpeakGame";
import { TrueFalseGame } from "./TrueFalseGame";
import { RainGame } from "./RainGame";
import { PinataGame } from "./PinataGame";
import { GapGame } from "./GapGame";
import { BuilderGame } from "./BuilderGame";
import { PairsGame } from "./PairsGame";
import { DictationGame } from "./DictationGame";
import { VerbGame } from "./VerbGame";
import { VERBS } from "@/lib/verbs";

/** Picks the game component for an id and runs it inside the shared GameShell. */
export function GameClient({ id, pool }: { id: GameId; pool: GameItem[] }) {
  const game = gameById(id)!;
  return (
    <GameShell game={game} wordCount={id === "verbs" ? VERBS.length : pool.length} countLabel={id === "verbs" ? "verbs" : "phrases"}>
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
          case "rain":
            return <RainGame pool={pool} api={api} />;
          case "pinata":
            return <PinataGame pool={pool} api={api} />;
          case "gap":
            return <GapGame pool={pool} api={api} />;
          case "builder":
            return <BuilderGame pool={pool} api={api} />;
          case "pairs":
            return <PairsGame pool={pool} api={api} />;
          case "dictation":
            return <DictationGame pool={pool} api={api} />;
          case "verbs":
            return <VerbGame api={api} />;
        }
      }}
    </GameShell>
  );
}
