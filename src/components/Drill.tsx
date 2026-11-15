"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FinishLink } from "@/components/FinishLink";
import { useRouter } from "next/navigation";
import { normalize, scoreAttempt, wordHints, PASS_SCORE } from "@/lib/score";
import { sfx } from "@/lib/sfx";
import { XP, localDay, MAX_HEARTS, predictStreak } from "@/lib/progress";
import { flushOutbox, sendOrQueue } from "@/lib/outbox";
import { loadSnapshot } from "@/lib/snapshot";
import { haptic } from "@/lib/haptics";
import { quip, moodFor, type Mood, type Sass } from "@/lib/lola";
import type { Badge } from "@/lib/badges";
import type { Exercise } from "@/lib/exercises";
import { Lola } from "@/components/Lola";
import { SpeakExercise } from "@/components/exercises/SpeakExercise";
import { ChooseExercise } from "@/components/exercises/ChooseExercise";
import { TilesExercise } from "@/components/exercises/TilesExercise";
import { ListenExercise } from "@/components/exercises/ListenExercise";
import { MatchExercise } from "@/components/exercises/MatchExercise";
import type { AnswerFn, AnswerMode } from "@/components/exercises/types";

export type { DrillItem } from "@/lib/exercises";

type Practice = "learn" | "review" | "placement";
type Result = {
  transcript: string;
  how: AnswerMode | "match";
  score: number;
  passed: boolean;
  hints: { word: string; ok: boolean }[] | null;
  mood: Mood;
  line: string;
};
type Finish = { xp: number; perfect: boolean; crowns: number | null; streak: number; froze: boolean; badges: Badge[] };

const CONFETTI_COLORS = ["var(--color-terra)", "var(--color-saffron)", "var(--color-olive)", "#5b8def", "#e86fa0"];
const SAID_LABEL: Record<Result["how"], string> = {
  speak: "You said",
  type: "You typed",
  listen: "You typed",
  choose: "You chose",
  tiles: "You built",
  match: "",
};

/**
 * Runs a sequence of exercises (speak, choose, tiles, listen, match).
 * Scoring is instant in the browser; attempts are saved in the background (queued on the device when offline).
 * Lessons cost a heart per mistake, and missed exercises come back once at the end.
 * The finish screen shows predicted streak/crowns at once; the server's numbers replace them when they arrive.
 */
export function Drill({
  exercises,
  practice,
  title,
  slug,
  hearts: startHearts = MAX_HEARTS,
  heartsNextAt = null,
  sass = "spicy",
  crowns: startCrowns = null,
}: {
  exercises: Exercise[];
  practice: Practice;
  title: string;
  slug?: string;
  hearts?: number;
  heartsNextAt?: number | null;
  sass?: Sass;
  /** Current crowns for this lesson, to predict the new crown level instantly. */
  crowns?: number | null;
}) {
  const router = useRouter();
  const [queue, setQueue] = useState(exercises);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [hearts, setHearts] = useState(startHearts);
  const [saveState, setSaveState] = useState<"queued" | "rejected" | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [xpPops, setXpPops] = useState<number[]>([]);
  /** The finish save in flight, so Continue can wait for it before showing Learn / Home. */
  const finishSaved = useRef<Promise<void> | null>(null);
  const heartsTouched = useRef(false);
  const replayed = useRef(new Set<string>());
  const placement = useRef(new Map<string, boolean>());
  const startedAt = useRef(Date.now());

  const usesHearts = practice === "learn";
  const outOfHearts = usesHearts && hearts <= 0 && !result;
  const ex = queue[index];
  const done = index >= queue.length;
  const exitHref = practice === "review" ? "/" : "/learn";

  // Focus mode: hide the tab bar while drilling.
  useEffect(() => {
    if (done || outOfHearts) return;
    document.body.classList.add("drilling");
    return () => document.body.classList.remove("drilling");
  }, [done, outOfHearts]);

  // Hearts can arrive after the drill starts (static lesson pages load them separately).
  useEffect(() => {
    if (!heartsTouched.current) setHearts(startHearts);
  }, [startHearts]);

  // Finish: bonus XP, crowns, streak and badges from the server.
  useEffect(() => {
    if (!done) return;
    sfx.complete();
    // First practice today grows the streak (read before the finish save updates anything).
    const snap = loadSnapshot();
    const streakUp = !snap || !(snap.today === localDay() && snap.todayActive);
    const passedSlugs = [...placement.current].filter(([, ok]) => ok).map(([s]) => s);
    finishSaved.current = (async () => {
      // Answers saved offline must reach the server first: it checks them before giving rewards.
      await flushOutbox();
      const { status, data } = await sendOrQueue<Finish>("/api/progress", {
        kind: practice === "learn" ? "lesson" : practice,
        slug,
        scores,
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        day: localDay(),
        hour: new Date().getHours(),
        passedSlugs,
      });
      if (status === "sent" && data) {
        setFinish(data);
        // After the finish drum roll: the biggest reward gets its own pattern.
        const reward = data.badges?.length
          ? "badge"
          : data.crowns !== null && startCrowns !== null && data.crowns > startCrowns
            ? "crown"
            : streakUp
              ? "streak"
              : null;
        if (reward) setTimeout(() => haptic(reward), 700);
      }
      // Home and Learn are in the client cache; refresh them so they show the new progress.
      router.refresh();
    })();
    // Run once when the drill ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  // Instant predictions for the finish screen (replaced by the server's answer).
  const predictedStreak = useMemo(() => (done ? predictStreak(loadSnapshot(), localDay()) : null), [done]);
  const predictedCrowns = practice === "learn" && startCrowns !== null ? Math.min(5, startCrowns + 1) : null;

  const localPerfect = scores.length > 0 && scores.every((s) => s >= PASS_SCORE);
  // Lola's closing line is picked once when the drill ends.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const closingLine = useMemo(() => (done ? quip(localPerfect ? "perfect" : "done", sass) : ""), [done]);

  const confetti = useMemo(
    () =>
      done
        ? Array.from({ length: 36 }, (_, i) => ({
            left: Math.random() * 100,
            delay: Math.random() * 0.6,
            color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          }))
        : [],
    [done],
  );

  const onAnswer: AnswerFn = (transcript, how, opts) => {
    if (!ex || ex.kind === "match" || result) return;
    const item = ex.item;
    let score = scoreAttempt(item.es, transcript);
    if (opts?.exact && normalize(item.es) !== normalize(transcript)) score = Math.min(score, 60);
    const passed = score >= PASS_SCORE;

    setResult({
      transcript,
      how,
      score,
      passed,
      hints: (how === "speak" || how === "type" || how === "listen") && score < 100 ? wordHints(item.es, transcript) : null,
      mood: moodFor(score, PASS_SCORE),
      line: quip(passed ? "correct" : score >= 50 ? "close" : "wrong", sass),
    });
    setScores((s) => [...s, score]);
    setXpEarned((x) => x + (passed ? XP.correct : XP.tried));
    if (passed) {
      sfx.correct();
      const id = Date.now();
      setXpPops((p) => [...p, id]);
      setTimeout(() => setXpPops((p) => p.filter((x) => x !== id)), 1200);
    } else sfx.wrong(score >= 50 ? "almost" : "wrong");

    if (practice === "placement" && item.lessonSlug) {
      placement.current.set(item.lessonSlug, (placement.current.get(item.lessonSlug) ?? true) && passed);
    }
    if (!passed) {
      if (usesHearts) {
        heartsTouched.current = true;
        setHearts((h) => Math.max(0, h - 1));
        // A heart thud after the "wrong" buzz; a longer one when it was the last heart.
        setTimeout(() => haptic(hearts <= 1 ? "noHearts" : "heart"), 260);
      }
      // Mistakes come back once at the end (not in placement).
      if (practice !== "placement" && !replayed.current.has(ex.id)) {
        replayed.current.add(ex.id);
        setQueue((q) => [...q, { ...ex, id: `${ex.id}-again` }]);
      }
    }

    sendOrQueue("/api/attempts", {
      term: item.es,
      translation: item.en,
      lessonSlug: item.lessonSlug,
      transcript,
      mode: how,
      exact: !!opts?.exact,
      practice,
      day: localDay(),
    }).then(({ status }) => setSaveState(status === "sent" ? null : status));
  };

  function onMatchDone(mistakes: number) {
    setResult({
      transcript: "",
      how: "match",
      score: Math.max(40, 100 - mistakes * 15),
      passed: true,
      hints: null,
      mood: mistakes === 0 ? "shocked" : "proud",
      line: quip("correct", sass),
    });
  }

  function retry() {
    if (!ex) return;
    // Retry the same exercise now; drop its queued copy at the end.
    setQueue((q) => q.filter((e) => e.id !== `${ex.id}-again`));
    replayed.current.delete(ex.id);
    setResult(null);
    setQueue((q) => {
      const copy = [...q];
      copy[index] = { ...ex, id: `${ex.id}-retry${Date.now()}` };
      return copy;
    });
  }

  function next() {
    setResult(null);
    setIndex((i) => i + 1);
  }

  /* ---------- Out of hearts ---------- */
  if (outOfHearts && !done) {
    const mins = heartsNextAt ? Math.max(1, Math.ceil((heartsNextAt - Date.now()) / 60000)) : 30;
    return (
      <div className="card anim-pop mt-8 p-6 text-center">
        <Lola mood="sad" size={96} className="mx-auto" />
        <h2 className="mt-3 text-2xl font-bold">Out of hearts 💔</h2>
        <p className="mt-2 text-muted">{quip("noHearts", sass)}</p>
        <p className="mt-1 text-sm text-muted">Next heart in about {mins} min · a finished review gives one back.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/learn" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            Quit
          </Link>
          <Link href="/review" className="btn-3d rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
            Review for a heart
          </Link>
        </div>
      </div>
    );
  }

  /* ---------- Finished ---------- */
  if (done) {
    const correct = scores.filter((s) => s >= PASS_SCORE).length;
    const accuracy = scores.length ? Math.round((correct / scores.length) * 100) : 100;
    const perfect = finish?.perfect ?? (scores.length > 0 && correct === scores.length);
    return (
      <>
        {confetti.map((c, i) => (
          <span key={i} className="confetti" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s` }} />
        ))}
        <div className="anim-pop mt-6 text-center">
          <Lola mood={perfect ? "shocked" : "proud"} size={110} className="mx-auto" />
          <h2 className="mt-2 text-2xl font-bold">{perfect ? "¡Perfecto!" : "¡Muy bien!"}</h2>
          <p className="mt-1 text-muted">{closingLine}</p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="XP" value={`+${xpEarned + (finish?.xp ?? 0)}`} tone="text-saffron" />
          <Stat label="Accuracy" value={`${accuracy}%`} tone="text-olive" />
          <Stat
            label="Streak"
            value={finish ? `🔥 ${finish.streak}` : predictedStreak !== null ? `🔥 ${predictedStreak}` : "…"}
            tone="text-terra"
          />
        </div>

        {(finish?.crowns ?? predictedCrowns) ? (
          <p className="mt-4 text-center text-sm font-medium">
            {"👑".repeat(finish?.crowns ?? predictedCrowns ?? 0)}
            <span className="text-muted"> Crown level {finish?.crowns ?? predictedCrowns}/5</span>
          </p>
        ) : null}
        {finish?.froze && <p className="mt-2 text-center text-sm">❄️ A streak freeze saved your streak yesterday.</p>}

        {finish?.badges?.length ? (
          <section className="card anim-pop mt-5 p-4">
            <p className="text-sm font-semibold">New badge{finish.badges.length > 1 ? "s" : ""}!</p>
            <ul className="mt-2 grid gap-2">
              {finish.badges.map((b) => (
                <li key={b.id} className="flex items-center gap-3">
                  <span className="text-3xl">{b.emoji}</span>
                  <div>
                    <p className="font-semibold">{b.title}</p>
                    <p className="text-xs text-muted">{b.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <FinishLink
          href={exitHref}
          waitFor={() => finishSaved.current}
          className="btn-3d mt-6 block rounded-2xl bg-terra py-3 text-center font-semibold text-white"
        >
          Continue
        </FinishLink>
      </>
    );
  }

  /* ---------- Exercise ---------- */
  const locked = !!result;
  const item = ex.kind === "match" ? null : ex.item;

  return (
    <div className={result ? "pb-64" : ""}>
      <header className="flex items-center gap-3">
        <Link href={exitHref} className="text-2xl leading-none text-muted" aria-label="Quit">
          ✕
        </Link>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-olive transition-all duration-500 ease-out"
            style={{ width: `${((index + (result ? 1 : 0)) / queue.length) * 100}%` }}
          />
        </div>
        <span className="relative">
          {usesHearts ? (
            <span className={`text-sm font-bold text-terra ${result && !result.passed ? "anim-shake" : ""}`}>❤️ {hearts}</span>
          ) : (
            <span className="text-sm text-muted">
              {index + 1}/{queue.length}
            </span>
          )}
          {xpPops.map((id) => (
            <span key={id} className="anim-float-up absolute -top-1 right-0 whitespace-nowrap text-sm font-bold text-saffron" aria-hidden>
              +{XP.correct} XP
            </span>
          ))}
        </span>
      </header>
      <p className="mt-2 text-xs text-muted">
        {title}
        {ex.id.endsWith("-again") && <span className="ml-2 font-semibold text-terra">· Fixing a mistake</span>}
      </p>

      <div key={ex.id} className="anim-card-in mt-3">
        {ex.kind === "speak" && <SpeakExercise item={ex.item} intro={ex.intro} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "choose" && <ChooseExercise item={ex.item} options={ex.options} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "tiles" && <TilesExercise item={ex.item} tiles={ex.tiles} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "listen" && <ListenExercise item={ex.item} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "match" && <MatchExercise pairs={ex.pairs} disabled={locked} onDone={onMatchDone} />}
      </div>

      {result && (
        <section
          className="anim-slide-up fixed inset-x-0 bottom-0 z-30 border-t-2 bg-card"
          style={{
            borderColor: result.passed ? "var(--color-olive)" : "var(--color-terra)",
            paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)",
          }}
        >
          <div className="mx-auto max-w-md px-4 pt-4 md:max-w-2xl lg:max-w-3xl">
            <div className="flex items-start gap-3">
              <Lola mood={result.mood} size={52} className="anim-pop shrink-0" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className={`text-xl font-bold ${result.passed ? "text-olive" : "text-terra"}`}>
                    {result.passed ? "¡Correcto!" : result.score >= 50 ? "Casi…" : "Not quite"}
                  </p>
                  {result.how !== "match" && (
                    <p className={`anim-pop text-xl font-bold ${result.passed ? "text-olive" : "text-terra"}`}>{result.score}%</p>
                  )}
                </div>
                <p className="text-sm italic text-muted">“{result.line}”</p>
              </div>
            </div>

            {result.how !== "match" && (
              <p className="mt-2 text-sm text-muted">
                {SAID_LABEL[result.how]}: <span className="text-ink">“{result.transcript}”</span>
              </p>
            )}
            {result.hints && (
              <p className="mt-1 flex flex-wrap gap-x-1.5 text-base font-semibold">
                {result.hints.map((h, i) => (
                  <span key={i} className={h.ok ? "text-olive" : "text-terra underline decoration-wavy"}>
                    {h.word}
                  </span>
                ))}
              </p>
            )}
            {!result.passed && item && (
              <p className="mt-1 text-sm text-muted">
                Correct: <span className="font-semibold text-ink">{item.es}</span>
              </p>
            )}
            {saveState === "queued" && (
              <p className="mt-1 text-xs text-muted">📶 Saved on this device. It&apos;ll sync when you&apos;re back online.</p>
            )}
            {saveState === "rejected" && <p className="mt-1 text-xs text-terra">Couldn&apos;t save this one.</p>}

            <div className="mt-4 flex gap-3">
              {!result.passed && (!usesHearts || hearts > 0) && (
                <button onClick={retry} className="btn-3d flex-1 rounded-2xl border border-line bg-card py-3 font-semibold">
                  Try again
                </button>
              )}
              <button
                autoFocus
                onClick={next}
                className={`btn-3d flex-1 rounded-2xl py-3 font-semibold text-white ${result.passed ? "bg-olive" : "bg-terra"}`}
              >
                Continue
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="card p-3 text-center">
      <p className={`text-xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
