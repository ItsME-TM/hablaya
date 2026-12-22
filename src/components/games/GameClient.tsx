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
import { GenderGame } from "./GenderGame";
import { SoundGame } from "./SoundGame";
import { QuestGame } from "./QuestGame";
import { EchoGame } from "./EchoGame";
import { CrosswordGame } from "./CrosswordGame";
import { ECHO_LADDERS } from "@/data/echo";
import { QUEST_SCENES } from "@/data/quests";
import { genderDeck } from "@/lib/gender";
import { SOUND_SETS } from "@/lib/soundPairs";
import { VERBS } from "@/lib/verbs";

/** Picks the game component for an id and runs it inside the shared GameShell. */
export function GameClient({ id, pool }: { id: GameId; pool: GameItem[] }) {
  const game = gameById(id)!;
  return (
    <GameShell game={game} {...gameCount(id, pool)}>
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
          case "gender":
            return <GenderGame pool={pool} api={api} />;
          case "sounds":
            return <SoundGame api={api} />;
          case "quest":
            return <QuestGame api={api} />;
          case "echo":
            return <EchoGame api={api} />;
          case "crossword":
            return <CrosswordGame pool={pool} api={api} />;
          case "duel":
            return null; // DuelClient runs duels
        }
      }}
    </GameShell>
  );
}

/** What the start screen counts: phrases for most games, verbs / nouns / sound sets for the built-in ones. */
function gameCount(id: GameId, pool: GameItem[]): { wordCount: number; countLabel: string } {
  if (id === "verbs") return { wordCount: VERBS.length, countLabel: "verbs" };
  if (id === "gender") return { wordCount: genderDeck(pool).length, countLabel: "nouns" };
  if (id === "sounds") return { wordCount: SOUND_SETS.length, countLabel: "sound pairs" };
  if (id === "quest") return { wordCount: QUEST_SCENES.length, countLabel: "scenes" };
  if (id === "echo") return { wordCount: ECHO_LADDERS.length, countLabel: "sentences" };
  return { wordCount: pool.length, countLabel: "phrases" };
}
