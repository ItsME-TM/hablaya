"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ALL_ITEMS } from "@/data/lessons";
import { buildReviewExercises, type Exercise } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { unsentAnswers } from "@/lib/outbox";
import { dueWords, mistakeWords } from "@/lib/practice";
import { loadPractice } from "@/lib/practiceStore";
import { Drill } from "@/components/Drill";
import { Lola } from "@/components/Lola";
import { DrillSkeleton } from "@/components/Skeletons";

type Loaded = { state: "loading" } | { state: "failed" } | { state: "ready"; exercises: Exercise[]; sass: Sass };

const PLAIN_BUTTON = "btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold";
const MAIN_BUTTON = "btn-3d rounded-full bg-terra px-5 py-2.5 font-semibold text-white";

/**
 * Review ("due") and Practise mistakes ("mistakes"). The page itself is the same for everyone and the words come from
 * api/practice, or from the copy on this device when there's no signal. Both count as a review, so they earn a heart.
 */
export function ReviewClient({ mode }: { mode: "due" | "mistakes" }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadPractice().then((data) => {
      if (cancelled) return;
      if (!data) return setLoaded({ state: "failed" });
      const options = { answered: unsentAnswers() };
      const words = mode === "due" ? dueWords(data.words, options) : mistakeWords(data.words, options);
      const items = words.map((w) => ({ es: w.term, en: w.translation, lessonSlug: w.lesson_slug ?? undefined }));
      setLoaded({ state: "ready", exercises: buildReviewExercises(items, [...items, ...ALL_ITEMS]), sass: (data.sass as Sass) ?? "spicy" });
    });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (loaded.state === "loading") return <DrillSkeleton />;

  if (loaded.state === "failed") {
    return (
      <Message mood="sad" title="Couldn't load your words" text="Check your connection and try again. Once Review has opened online, it also works offline.">
        <button onClick={() => window.location.reload()} className={MAIN_BUTTON}>
          Try again
        </button>
      </Message>
    );
  }

  if (loaded.exercises.length === 0) {
    return mode === "due" ? (
      <Message mood="smug" title="Nothing to review" text="Suspiciously organised of you. Learn new phrases and they'll come back here at the right time.">
        <Link href="/review/mistakes" className={PLAIN_BUTTON}>
          🩹 Practise mistakes
        </Link>
        <Link href="/review/audio" className={PLAIN_BUTTON}>
          🎧 Hands-free
        </Link>
        <Link href="/words" className={PLAIN_BUTTON}>
          My words
        </Link>
        <Link href="/learn" className={MAIN_BUTTON}>
          Go to lessons
        </Link>
      </Message>
    ) : (
      <Message mood="shocked" title="No mistakes to fix" text="Either you're brilliant or you haven't started. Either way: a lesson!">
        <Link href="/learn" className={MAIN_BUTTON}>
          Go to lessons
        </Link>
      </Message>
    );
  }

  return <Drill exercises={loaded.exercises} practice="review" title={mode === "due" ? "🔁 Review" : "🩹 Practise mistakes"} sass={loaded.sass} />;
}

function Message({ mood, title, text, children }: { mood: "sad" | "smug" | "shocked"; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="card anim-pop mt-10 p-6 text-center">
      <Lola mood={mood} size={88} className="mx-auto" />
      <h1 className="mt-3 text-xl font-bold">{title}</h1>
      <p className="mt-1 text-muted">{text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}
