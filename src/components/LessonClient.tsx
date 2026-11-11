"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { poolFor, type Lesson } from "@/data/lessons";
import { getLesson } from "@/lib/lessonSource";
import { buildLessonExercises, lessonMode, type Exercise } from "@/lib/exercises";
import { currentHearts } from "@/lib/progress";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";
import { DrillSkeleton } from "@/components/Skeletons";

type Me = { hearts: number; heartsNextAt: number | null; sass: Sass; crowns: number };

/**
 * Runs a lesson on a static page. Starter lessons arrive with the page (pre-built, served instantly);
 * AI lessons, hearts, sass and crowns are loaded here in parallel with the user's own session.
 * The lesson starts as soon as its phrases and crown level are ready; hearts update the moment they arrive.
 * The crown level decides how hard the exercises are (see buildLessonExercises).
 */
const MODE_LABEL = { learn: "", practice: " · Practice", challenge: " · Challenge" } as const;

export function LessonClient({ slug, starter }: { slug: string; starter: Lesson | null }) {
  const [lesson, setLesson] = useState<Lesson | null>(starter);
  const [missing, setMissing] = useState(false);
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  // Times this lesson was completed; null until known.
  const [crowns, setCrowns] = useState<number | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    if (!starter) {
      getLesson(supabase, slug).then((l) => {
        if (cancelled) return;
        if (l) setLesson(l);
        else setMissing(true);
      });
    }

    Promise.all([
      supabase.from("profiles").select("hearts, hearts_at, sass").maybeSingle(),
      supabase.from("lesson_progress").select("crowns").eq("lesson_slug", slug).maybeSingle(),
    ]).then(([{ data: p }, { data: lp }]) => {
      if (cancelled) return;
      setCrowns(lp?.crowns ?? 0);
      if (!p) return;
      const h = currentHearts(p.hearts, p.hearts_at);
      setMe({ hearts: h.hearts, heartsNextAt: h.nextAt, sass: (p.sass as Sass) ?? "spicy", crowns: lp?.crowns ?? 0 });
    });

    // Never keep the learner waiting on a slow connection: start as a first-time lesson.
    const giveUp = setTimeout(() => !cancelled && setCrowns((c) => c ?? 0), 2500);

    return () => {
      cancelled = true;
      clearTimeout(giveUp);
    };
  }, [slug, starter]);

  // Shuffled exercises are built in the browser, after mount, so the static HTML is the same for everyone.
  useEffect(() => {
    if (!lesson || crowns === null) return;
    const items = lesson.items.map((i) => ({ ...i, lessonSlug: lesson.slug }));
    setExercises(buildLessonExercises(items, [...items, ...poolFor(lesson.slug)], crowns));
  }, [lesson, crowns]);

  if (missing) {
    return (
      <div className="card mt-10 p-6 text-center">
        <p className="text-4xl">🤷‍♀️</p>
        <h1 className="mt-3 text-xl font-bold">Lesson not found</h1>
        <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Back to lessons
        </Link>
      </div>
    );
  }
  if (!lesson || !exercises) return <DrillSkeleton />;

  return (
    <Drill
      exercises={exercises}
      practice="learn"
      slug={lesson.slug}
      title={`${lesson.emoji} ${lesson.title}${MODE_LABEL[lessonMode(crowns ?? 0)]}`}
      hearts={me?.hearts}
      heartsNextAt={me?.heartsNextAt ?? null}
      sass={me?.sass ?? "spicy"}
      crowns={me ? me.crowns : null}
    />
  );
}
