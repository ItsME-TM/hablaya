"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { HeroStage } from "@/components/HeroStage";
import { savePet } from "@/components/LessonBuddy";
import type { HeroDress } from "@/components/heroDressing";
import { heroModel } from "@/data/heroes";
import { PET_MOOD_LINE, localDay, type PetMood } from "@/lib/progress";

/** The day the pet last celebrated on this device: it celebrates once a day, not on every visit. */
const CELEBRATED_KEY = "hablaya.petCelebrated";

/**
 * The learner's 3D pet with today's mood (Home and Profile): asleep until they practise, celebrating once the daily
 * goal is done, and a little bigger every level. Also remembers the pet for the lesson buddy.
 */
export function PetCard({
  heroId,
  level,
  mood,
  height,
  dress,
  title,
  fallback,
}: {
  heroId: string;
  level: number;
  mood: PetMood;
  height: number;
  dress?: HeroDress;
  title: string;
  fallback?: ReactNode;
}) {
  // Decided after mounting (it reads this device's storage), so server and browser render the same first; the 3D
  // view waits for it, so it is built once with the right mood.
  const [shownMood, setShownMood] = useState<PetMood | null>(null);

  useEffect(() => {
    savePet({ hero: heroId, level });
    if (mood !== "celebrate") {
      setShownMood(mood);
      return;
    }
    const today = localDay();
    let celebrated: string | null = null;
    try {
      celebrated = localStorage.getItem(CELEBRATED_KEY);
      localStorage.setItem(CELEBRATED_KEY, today);
    } catch {}
    setShownMood(celebrated === today ? "calm" : "celebrate");
  }, [heroId, level, mood]);

  if (!heroModel(heroId)) return null;
  return (
    <section className="card anim-rise relative mt-4 overflow-hidden">
      <div className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(circle at 50% 70%, var(--color-saffron), transparent 65%)" }} />
      {shownMood ? (
        <HeroStage heroId={heroId} height={height} level={level} mood={shownMood} dress={dress} fallback={fallback} />
      ) : (
        <div style={{ height }} aria-hidden />
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center">
        <p className="text-xs font-semibold">{PET_MOOD_LINE[mood]}</p>
        <p className="text-xs font-semibold text-muted">
          {title} · tap to play ·{" "}
          <Link href="/avatar" className="pointer-events-auto font-bold text-terra">
            change
          </Link>
        </p>
      </div>
    </section>
  );
}
