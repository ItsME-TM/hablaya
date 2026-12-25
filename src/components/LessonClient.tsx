"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Lesson, lessonPool } from "@/data/lessons";
import { getAiLesson } from "@/lib/aiLesson";
import { buildLegendaryExercises, buildLessonExercises, lessonMode, type Exercise } from "@/lib/exercises";
import { LEGENDARY_CROWNS, LEGENDARY_LIVES, xpMultiplier } from "@/lib/rewards";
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
 * `?legendary=1` on a mastered lesson (5 crowns) runs the legendary version instead (buildLegendaryExercises).
 */
const MODE_LABEL = { learn: "", practice: " · Practice", challenge: " · Challenge" } as const;

export function LessonClient({ slug, starter, pool: others }: { slug: string; starter: Lesson | null; pool: ReturnType<typeof lessonPool> }) {
  const [lesson, setLesson] = useState<Lesson | null>(starter);
  const [missing, setMissing] = useState(false);
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  // Times this lesson was completed; null until known.
  const [crowns, setCrowns] = useState<number | null>(null);
  /** Asked for the legendary run (read from the URL after mount: the page itself is static). */
  const [wantsLegendary, setWantsLegendary] = useState(false);
  /** 2 while a double-XP boost runs. */
  const [multiplier, setMultiplier] = useState(1);
  const legendary = wantsLegendary && (crowns ?? 0) >= LEGENDARY_CROWNS;

  useEffect(() => {
    setWantsLegendary(new URLSearchParams(window.location.search).get("legendary") === "1");
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    // Before migration 0004 there is no wallets table: the read just fails and XP shows as normal.
    supabase
      .from("wallets")
      .select("xp_boost_until")
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setMultiplier(xpMultiplier(data?.xp_boost_until ?? null));
      });

    if (!starter) {
      getAiLesson(supabase, slug).then((l) => {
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
    const pool = [...items, ...others];
    setExercises(legendary ? buildLegendaryExercises(items, pool) : buildLessonExercises(items, pool, crowns));
  }, [lesson, crowns, legendary, others]);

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
      practice={legendary ? "legendary" : "learn"}
      slug={lesson.slug}
      title={legendary ? `🏆 ${lesson.title} · Legendary` : `${lesson.emoji} ${lesson.title}${MODE_LABEL[lessonMode(crowns ?? 0)]}`}
      xpMultiplier={multiplier}
      lives={legendary ? LEGENDARY_LIVES : undefined}
      hearts={me?.hearts}
      heartsNextAt={me?.heartsNextAt ?? null}
      sass={me?.sass ?? "spicy"}
      crowns={me ? me.crowns : null}
    />
  );
}
