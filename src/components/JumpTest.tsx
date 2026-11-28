"use client";
import { useState } from "react";
import Link from "next/link";
import type { Exercise } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";
import { Lola } from "@/components/Lola";
import { unlockSpeech } from "@/lib/speech";

/** Intro card ("Jump to Unit 7? Pass a short test…"), then the test itself in the Drill with lives. */
export function JumpTest({
  exercises,
  unit,
  unitTitle,
  skippedUnits,
  skippedLessons,
  lives,
  sass,
}: {
  exercises: Exercise[];
  unit: number;
  unitTitle: string;
  skippedUnits: number;
  skippedLessons: number;
  lives: number;
  sass: Sass;
}) {
  const [started, setStarted] = useState(false);

  if (started) {
    return <Drill exercises={exercises} practice="jump" title={`⏩ Jump to ${unitTitle}`} lives={lives} jumpUnit={unit} sass={sass} />;
  }

  return (
    <div className="card anim-pop mt-8 p-6 text-center">
      <Lola mood="smug" size={96} className="mx-auto" />
      <h1 className="mt-3 text-2xl font-bold">Jump to {unitTitle}?</h1>
      <p className="mt-2 text-muted">
        Pass a {exercises.length}-question test and the {skippedLessons} lesson{skippedLessons === 1 ? "" : "s"} in the{" "}
        {skippedUnits === 1 ? "unit" : `${skippedUnits} units`} before it count as done. You have {lives} lives.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/learn" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
          Not now
        </Link>
        <button
          onClick={() => {
            unlockSpeech();
            setStarted(true);
          }}
          className="btn-3d rounded-full bg-lavender px-6 py-2.5 font-semibold text-white"
        >
          Start test
        </button>
      </div>
    </div>
  );
}
