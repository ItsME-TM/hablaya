"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { FinishLink } from "@/components/FinishLink";
import { useRouter } from "next/navigation";
import { normalize, scoreAttempt, wordHints, PASS_SCORE } from "@/lib/score";
import { sfx } from "@/lib/sfx";
import { XP, localDay, MAX_HEARTS, predictStreak } from "@/lib/progress";
import { flushOutbox, sendOrQueue } from "@/lib/outbox";
import { loadSnapshot } from "@/lib/snapshot";
import { haptic } from "@/lib/haptics";
import { celebrateFinish } from "@/lib/celebrate";
import { useFocusMode } from "@/lib/focusMode";
import { quip, moodFor, type Mood, type Sass } from "@/lib/lola";
import type { Badge } from "@/lib/badges";
import type { Exercise } from "@/lib/exercises";
import { Lola } from "@/components/Lola";
import { LessonBuddy } from "@/components/LessonBuddy";
import { MemoryHooks } from "@/components/MemoryHooks";
import { Sheet } from "@/components/Sheet";
import { CountUp } from "@/components/CountUp";
import { DrawMark } from "@/components/Motion";
import { SpeakExercise } from "@/components/exercises/SpeakExercise";
import { ChooseExercise } from "@/components/exercises/ChooseExercise";
import { TilesExercise } from "@/components/exercises/TilesExercise";
import { ListenExercise } from "@/components/exercises/ListenExercise";
import { MatchExercise } from "@/components/exercises/MatchExercise";
import type { AnswerFn, AnswerMode } from "@/components/exercises/types";

export type { DrillItem } from "@/lib/exercises";

/** "legendary" = the hard run of a mastered lesson: own lives, no retries, no mistake replays, no hearts. */
type Practice = "learn" | "review" | "placement" | "legendary" | "jump";
type Result = {
  transcript: string;
  how: AnswerMode | "match";
  score: number;
  passed: boolean;
  hints: { word: string; ok: boolean }[] | null;
  mood: Mood;
  line: string;
};
type Finish = {
  xp: number;
  perfect: boolean;
  crowns: number | null;
  streak: number;
  froze: boolean;
  badges: Badge[];
  totalXp?: number | null;
  todayXp?: number | null;
  goal?: number | null;
  /** Gems earned by this finish, the new balance, and a double-XP boost it started (minutes). */
  gems?: number;
  gemsTotal?: number | null;
  boostMinutes?: number;
  legendary?: boolean;
};

/** Right answers in a row that earn a "N in a row!" pill (and every 5 after the last one). */
const COMBO_MILESTONES = [3, 5, 10];
const COMBO_REPEAT_EVERY = 5;
/** From this many in a row the progress bar glows. */
const COMBO_GLOW_FROM = 3;
const COMBO_PILL_MS = 1800;
/** A sliver of fill at the start, so the bar's shine shows from the first exercise. */
const MIN_PROGRESS_PERCENT = 4;

function isComboMilestone(combo: number) {
  if (COMBO_MILESTONES.includes(combo)) return true;
  const last = COMBO_MILESTONES[COMBO_MILESTONES.length - 1];
  return combo > last && (combo - last) % COMBO_REPEAT_EVERY === 0;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const CONFETTI_COLORS = ["var(--color-terra)", "var(--color-saffron)", "var(--color-olive)", "var(--color-sky)", "var(--color-lavender)"];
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
  xpMultiplier = 1,
  lives,
  jumpUnit,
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
  /** 2 while a double-XP boost runs (the server doubles the real XP; this keeps the numbers on screen honest). */
  xpMultiplier?: number;
  /** Lives instead of hearts (legendary run, jump test): no retries, no mistake replays, the run ends at 0. */
  lives?: number;
  /** Jump test: the unit (0-based) the learner jumps to; sent with the finish so the server can check it. */
  jumpUnit?: number;
}) {
  const router = useRouter();
  const [queue, setQueue] = useState(exercises);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [hearts, setHearts] = useState(startHearts);
  /** The pet in the corner reacts to each answer (the key changes on every answer). */
  const [buddy, setBuddy] = useState<{ how: "happy" | "sad"; key: number }>({ how: "happy", key: 0 });
  const [saveState, setSaveState] = useState<"queued" | "rejected" | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [xpPops, setXpPops] = useState<number[]>([]);
  const [heartPops, setHeartPops] = useState<number[]>([]);
  /** Right answers in a row (match exercises don't count either way). */
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  /** The milestone shown in the "N in a row!" pill, or null. */
  const [comboPill, setComboPill] = useState<number | null>(null);
  const [quitOpen, setQuitOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  /** The finish save in flight, so Continue can wait for it before showing Learn / Home. */
  const finishSaved = useRef<Promise<void> | null>(null);
  const heartsTouched = useRef(false);
  const replayed = useRef(new Set<string>());
  const placement = useRef(new Map<string, boolean>());
  const startedAt = useRef(Date.now());

  const usesHearts = practice === "learn";
  const outOfHearts = usesHearts && hearts <= 0 && !result;
  const isLegendary = practice === "legendary";
  const usesLives = lives !== undefined;
  const [misses, setMisses] = useState(0);
  const livesLeft = (lives ?? 0) - misses;
  // Shown after the feedback bar of the last miss is closed.
  const livesFailed = usesLives && livesLeft <= 0 && !result;
  const correctXp = XP.correct * xpMultiplier;
  const ex = queue[index];
  const done = index >= queue.length;
  const exitHref = practice === "review" ? "/" : "/learn";

  // Focus mode: hide the tab bar while drilling.
  useFocusMode(!done && !outOfHearts && !livesFailed);

  // Enter = Continue on the feedback bar (focused buttons handle Enter themselves).
  useEffect(() => {
    if (!result || quitOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result, quitOpen]);

  // Escape = the quit question (the sheet closes itself on Escape once open).
  useEffect(() => {
    if (done || quitOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") askToQuit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // askToQuit only reads scores.length, router and exitHref (fixed for this drill).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, quitOpen, scores.length]);

  // Hearts can arrive after the drill starts (static lesson pages load them separately).
  useEffect(() => {
    if (!heartsTouched.current) setHearts(startHearts);
  }, [startHearts]);

  // Finish: bonus XP, crowns, streak and badges from the server.
  useEffect(() => {
    if (!done) return;
    sfx.complete();
    setElapsedSeconds(Math.round((Date.now() - startedAt.current) / 1000));
    const passedSlugs = [...placement.current].filter(([, ok]) => ok).map(([s]) => s);
    finishSaved.current = (async () => {
      // Answers saved offline must reach the server first: it checks them before giving rewards.
      await flushOutbox();
      const { status, data } = await sendOrQueue<Finish>("/api/progress", {
        kind: practice === "learn" || isLegendary ? "lesson" : practice,
        legendary: isLegendary,
        unit: jumpUnit,
        slug,
        scores,
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        day: localDay(),
        hour: new Date().getHours(),
        passedSlugs,
      });
      if (status === "sent" && data) {
        setFinish(data);
        // Streak / daily goal / level up / badges / mastered lesson: full-screen celebrations after the finish screen.
        celebrateFinish(data, startCrowns);
      }
      // Home and Learn are in the client cache; refresh them so they show the new progress. (Offline, a refresh would
      // reload the whole page and lose this screen.)
      if (status === "sent") router.refresh();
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
    setBuddy((previous) => ({ how: passed ? "happy" : "sad", key: previous.key + 1 }));
    setXpEarned((x) => x + (passed ? XP.correct : XP.tried) * xpMultiplier);
    if (passed) {
      const newCombo = combo + 1;
      setCombo(newCombo);
      setBestCombo((best) => Math.max(best, newCombo));
      sfx.correct(newCombo);
      if (isComboMilestone(newCombo)) {
        setComboPill(newCombo);
        setTimeout(() => haptic("combo"), 220);
        setTimeout(() => setComboPill((shown) => (shown === newCombo ? null : shown)), COMBO_PILL_MS);
      }
      const id = Date.now();
      setXpPops((p) => [...p, id]);
      setTimeout(() => setXpPops((p) => p.filter((x) => x !== id)), 1200);
    } else {
      setCombo(0);
      setComboPill(null);
      sfx.wrong(score >= 50 ? "almost" : "wrong");
    }

    if (practice === "placement" && item.lessonSlug) {
      placement.current.set(item.lessonSlug, (placement.current.get(item.lessonSlug) ?? true) && passed);
    }
    if (!passed) {
      if (usesHearts) {
        heartsTouched.current = true;
        setHearts((h) => Math.max(0, h - 1));
        const popId = Date.now();
        setHeartPops((p) => [...p, popId]);
        setTimeout(() => setHeartPops((p) => p.filter((x) => x !== popId)), 1000);
        // A heart thud after the "wrong" buzz; a longer one when it was the last heart.
        setTimeout(() => haptic(hearts <= 1 ? "noHearts" : "heart"), 260);
      }
      if (usesLives) {
        setMisses((m) => m + 1);
        setTimeout(() => haptic(livesLeft <= 1 ? "noHearts" : "heart"), 260);
      }
      // Mistakes come back once at the end (not in placement or legendary).
      if (practice !== "placement" && !usesLives && !replayed.current.has(ex.id)) {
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

  /** Nothing answered yet: just leave. Otherwise ask first, like Duolingo's "Wait, don't go!". */
  function askToQuit() {
    if (scores.length === 0) {
      router.push(exitHref);
      return;
    }
    setQuitOpen(true);
  }

  /* ---------- Out of lives (legendary run, jump test) ---------- */
  if (livesFailed && !done) {
    return (
      <div className="card anim-pop mt-8 p-6 text-center">
        <Lola mood="sad" size={96} className="mx-auto" />
        <h2 className="mt-3 text-2xl font-bold">So close! 💜</h2>
        <p className="mt-2 text-muted">
          {isLegendary
            ? `Legendary allows only ${(lives ?? 1) - 1} mistakes. Your crowns are safe. Have another go when you're ready.`
            : `The jump test allows only ${(lives ?? 1) - 1} mistakes. Keep climbing the path, or try again.`}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/learn" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            Back to path
          </Link>
          <button onClick={() => window.location.reload()} className="btn-3d rounded-full bg-lavender px-5 py-2.5 font-semibold text-white">
            Try again
          </button>
        </div>
      </div>
    );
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
          <h2 className="mt-2 text-2xl font-bold">{isLegendary ? "🏆 ¡Legendario!" : practice === "jump" ? "⏩ ¡Adelante!" : perfect ? "¡Perfecto!" : "¡Muy bien!"}</h2>
          <p className="mt-1 text-muted">{closingLine}</p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Total XP" tone="text-saffron" delay={0.15}>
            +<CountUp value={xpEarned + (finish?.xp ?? 0)} />
          </Stat>
          <Stat label="Accuracy" tone="text-olive" delay={0.3}>
            <CountUp value={accuracy} />%
          </Stat>
          <Stat label="Time" tone="text-ink" delay={0.45}>
            ⏱ {formatDuration(elapsedSeconds)}
          </Stat>
          <Stat label="Streak" tone="text-terra" delay={0.6}>
            {finish ? `🔥 ${finish.streak}` : predictedStreak !== null ? `🔥 ${predictedStreak}` : "…"}
          </Stat>
        </div>
        {bestCombo >= COMBO_GLOW_FROM && (
          <p className="anim-rise mt-3 text-center text-sm font-semibold text-saffron" style={{ animationDelay: "0.75s" }}>
            🔥 Best combo: {bestCombo} in a row
          </p>
        )}

        {(finish?.crowns ?? predictedCrowns) ? (
          <p className="mt-4 text-center text-sm font-medium">
            {"👑".repeat(finish?.crowns ?? predictedCrowns ?? 0)}
            <span className="text-muted"> Crown level {finish?.crowns ?? predictedCrowns}/5</span>
          </p>
        ) : null}
        {finish?.froze && <p className="mt-2 text-center text-sm">❄️ A streak freeze saved your streak yesterday.</p>}
        {finish?.gems ? (
          <p className="anim-rise mt-3 text-center font-semibold text-lavender" style={{ animationDelay: "0.9s" }}>
            +{finish.gems} 💎 gems{typeof finish.gemsTotal === "number" ? <span className="text-muted"> · {finish.gemsTotal} total</span> : null}
          </p>
        ) : null}
        {finish?.boostMinutes ? (
          <p className="anim-rise mt-2 text-center font-semibold text-saffron" style={{ animationDelay: "1s" }}>
            ⚡ Perfect lesson! Double XP for the next {finish.boostMinutes} minutes.
          </p>
        ) : null}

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
      <LessonBuddy reaction={buddy.how} reactionKey={buddy.key} />
      <header className="flex items-center gap-3">
        <button type="button" onClick={askToQuit} className="text-2xl leading-none text-muted" aria-label="Quit">
          ✕
        </button>
        <div className="relative flex-1">
          <div className={`h-4 overflow-hidden rounded-full bg-line ${combo >= COMBO_GLOW_FROM ? "anim-combo-glow" : ""}`}>
            <div
              className={`progress-fill h-full rounded-full ${combo >= COMBO_GLOW_FROM ? "bg-saffron" : "bg-olive"}`}
              style={{ width: `${Math.max(MIN_PROGRESS_PERCENT, ((index + (result ? 1 : 0)) / queue.length) * 100)}%` }}
            />
          </div>
          {comboPill !== null && (
            <span
              key={comboPill}
              role="status"
              className="anim-combo-pop absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-saffron px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-ink shadow"
            >
              🔥 {comboPill} in a row!
            </span>
          )}
        </div>
        <span className="relative">
          {xpMultiplier > 1 && (
            <span className="mr-2 rounded-full bg-saffron/30 px-2 py-0.5 text-xs font-bold" title="Double XP is on">
              ⚡{xpMultiplier}×
            </span>
          )}
          {usesHearts ? (
            <span className={`text-sm font-bold text-terra ${result && !result.passed ? "anim-shake" : ""}`}>❤️ {hearts}</span>
          ) : usesLives ? (
            <span
              className={`text-sm font-bold tracking-tight ${result && !result.passed ? "anim-shake" : ""}`}
              aria-label={`${Math.max(0, livesLeft)} of ${lives} lives`}
            >
              {Array.from({ length: lives ?? 0 }, (_, i) => (i < livesLeft ? "💜" : "🤍")).join("")}
            </span>
          ) : (
            <span className="text-sm text-muted">
              {index + 1}/{queue.length}
            </span>
          )}
          {heartPops.map((id) => (
            <span key={id} className="anim-heart-break absolute -bottom-5 left-0 text-base" aria-hidden>
              💔
            </span>
          ))}
          {xpPops.map((id) => (
            <span key={id} className="anim-float-up absolute -top-1 right-0 whitespace-nowrap text-sm font-bold text-saffron" aria-hidden>
              +{correctXp} XP
            </span>
          ))}
        </span>
      </header>
      <p className="mt-2 text-xs text-muted">
        {title}
        {ex.id.endsWith("-again") && <span className="ml-2 font-semibold text-terra">· Fixing a mistake</span>}
      </p>

      <div key={ex.id} className="anim-card-in mt-3">
        {/* Right answers give the card a little bounce, wrong ones a shake. */}
        <div className={result ? (result.passed ? "anim-answer-bounce" : "anim-shake") : ""}>
        {ex.kind === "speak" && <SpeakExercise item={ex.item} intro={ex.intro} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "choose" && <ChooseExercise item={ex.item} options={ex.options} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "tiles" && <TilesExercise item={ex.item} tiles={ex.tiles} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "listen" && <ListenExercise item={ex.item} disabled={locked} onAnswer={onAnswer} />}
        {ex.kind === "match" && <MatchExercise pairs={ex.pairs} disabled={locked} onDone={onMatchDone} />}
        </div>
      </div>

      {result && (
        <section
          className="anim-slide-up fixed inset-x-0 bottom-0 z-30 border-t-2"
          style={{
            borderColor: result.passed ? "var(--color-olive)" : "var(--color-terra)",
            // A light wash of green / red over the card colour, so the result reads at a glance.
            background: `color-mix(in srgb, ${result.passed ? "var(--color-olive)" : "var(--color-terra)"} 14%, var(--color-card))`,
            paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)",
          }}
        >
          <div className="mx-auto max-w-md px-4 pt-4 md:max-w-2xl lg:max-w-3xl">
            <div className="flex items-start gap-3">
              <Lola mood={result.mood} size={52} className="anim-pop shrink-0" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className={`flex items-center gap-2 text-xl font-bold ${result.passed ? "text-olive" : "text-terra"}`}>
                    <span
                      aria-hidden
                      className={`anim-mark-badge flex h-7 w-7 items-center justify-center rounded-full text-white ${result.passed ? "bg-olive" : "bg-terra"}`}
                    >
                      <DrawMark kind={result.passed ? "check" : "cross"} className="h-4 w-4" />
                    </span>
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
              <>
                <p className="mt-1 text-sm text-muted">
                  Correct: <span className="font-semibold text-ink">{item.es}</span>
                </p>
                {/* A miss is the best moment for a hook: give the word somewhere to attach. */}
                <MemoryHooks item={item} className="mt-1" />
              </>
            )}
            {saveState === "queued" && (
              <p className="mt-1 text-xs text-muted">📶 Saved on this device. It&apos;ll sync when you&apos;re back online.</p>
            )}
            {saveState === "rejected" && <p className="mt-1 text-xs text-terra">Couldn&apos;t save this one.</p>}

            <div className="mt-4 flex gap-3">
              {!result.passed && !usesLives && (!usesHearts || hearts > 0) && (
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

      <Sheet open={quitOpen} onClose={() => setQuitOpen(false)} title="Wait, don't go!">
        <div className="mt-3 flex items-center gap-3">
          <Lola mood="sad" size={64} className="shrink-0" />
          <p className="text-muted">
            You&apos;re {Math.round((index / queue.length) * 100)}% through. If you quit now, the progress from this{" "}
            {practice === "review" ? "review" : "lesson"} won&apos;t count.
          </p>
        </div>
        <div className="mt-5 grid gap-3">
          <button autoFocus onClick={() => setQuitOpen(false)} className="btn-3d rounded-2xl bg-olive py-3 font-semibold text-white">
            Keep learning
          </button>
          <Link href={exitHref} className="rounded-2xl py-2 text-center font-semibold text-terra">
            End session
          </Link>
        </div>
      </Sheet>
    </div>
  );
}

function Stat({ label, tone, delay, children }: { label: string; tone: string; delay: number; children: ReactNode }) {
  return (
    <div className="card anim-rise p-3 text-center" style={{ animationDelay: `${delay}s` }}>
      <p className={`text-xl font-bold ${tone}`}>{children}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
