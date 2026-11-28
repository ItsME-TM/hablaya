"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { speak, speakEnglish, stopSpeaking, unlockSpeech, useSpeechInput } from "@/lib/speech";
import { PASS_SCORE, scoreAttempt } from "@/lib/score";
import { localDay } from "@/lib/progress";
import { flushOutbox, sendOrQueue } from "@/lib/outbox";
import { celebrateFinish } from "@/lib/celebrate";
import { useFocusMode } from "@/lib/focusMode";
import { unlockAudio, sfx } from "@/lib/sfx";
import type { DrillItem } from "@/lib/exercises";
import { Lola } from "@/components/Lola";
import { FinishLink } from "@/components/FinishLink";
import { MicFeedback } from "@/components/MicFeedback";

type Phase = "ready" | "prompt" | "listening" | "feedback" | "paused" | "done";
type Answer = { item: DrillItem; said: string; score: number };

/** A short breath between phrases, so it doesn't feel rushed. */
const PAUSE_BETWEEN_MS = 600;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hands-free review: Lola reads the English, you say the Spanish, she tells you how it went and says it
 * correctly, then the next one comes on its own. Answers save like a normal review (queued when offline),
 * and the finish counts as a review (XP, a heart back).
 */
export function AudioReview({ items }: { items: DrillItem[] }) {
  const router = useRouter();
  const { listen, stop, state, mode, interim, level } = useSpeechInput();
  const [phase, setPhase] = useState<Phase>("ready");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [last, setLast] = useState<Answer | null>(null);
  /** Set to stop the loop (pause, leaving the page). */
  const stopRequested = useRef(false);
  const startedAt = useRef(0);
  const finishSaved = useRef<Promise<void> | null>(null);
  /** Answers sent this session (a ref: the loop runs across renders and must see the real count). */
  const answeredCount = useRef(0);

  useFocusMode(phase !== "ready" && phase !== "done");

  // Leaving the page stops talking and listening.
  useEffect(
    () => () => {
      stopRequested.current = true;
      stopSpeaking();
    },
    [],
  );

  async function run(from: number) {
    stopRequested.current = false;
    for (let i = from; i < items.length; i++) {
      if (stopRequested.current) return;
      const item = items[i];
      setIndex(i);
      setLast(null);

      setPhase("prompt");
      await speakEnglish(item.en);
      if (stopRequested.current) return;

      setPhase("listening");
      const said = (await listen()).trim();
      if (stopRequested.current) return;

      setPhase("feedback");
      if (said) {
        const score = scoreAttempt(item.es, said);
        const answer = { item, said, score };
        setLast(answer);
        setAnswers((list) => [...list, answer]);
        answeredCount.current += 1;
        if (score >= PASS_SCORE) {
          sfx.correct();
          await speak("¡Muy bien!");
        } else {
          sfx.wrong(score >= 50 ? "almost" : "wrong");
          await speak("Casi. Escucha.");
        }
        sendOrQueue("/api/attempts", {
          term: item.es,
          translation: item.en,
          lessonSlug: item.lessonSlug,
          transcript: said,
          mode: "speak",
          practice: "review",
          day: localDay(),
        });
      }
      // Always hear it said right before moving on.
      await speak(item.es);
      await wait(PAUSE_BETWEEN_MS);
    }
    finish();
  }

  function start() {
    unlockSpeech();
    unlockAudio();
    startedAt.current = Date.now();
    run(0);
  }

  /** ✕: stop talking and listening, then finish with what was answered. */
  function endNow() {
    stopRequested.current = true;
    stop();
    stopSpeaking();
    finish();
  }

  function pause() {
    stopRequested.current = true;
    stop();
    stopSpeaking();
    setPhase("paused");
  }

  function finish() {
    setPhase("done");
    sfx.complete();
    finishSaved.current = (async () => {
      // The server only counts a review that saved answers.
      if (answeredCount.current === 0) return;
      await flushOutbox();
      const { status, data } = await sendOrQueue<Parameters<typeof celebrateFinish>[0]>("/api/progress", {
        kind: "review",
        scores: [],
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        day: localDay(),
        hour: new Date().getHours(),
      });
      if (status === "sent") celebrateFinish(data);
      router.refresh();
    })();
  }

  if (mode === "none") {
    return (
      <Shell>
        <Lola mood="thinking" size={88} className="mx-auto" />
        <p className="mt-3 text-muted">This browser can&apos;t listen, so hands-free review won&apos;t work here.</p>
        <Link href="/review" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Normal review
        </Link>
      </Shell>
    );
  }

  if (phase === "ready") {
    return (
      <Shell>
        <Lola mood="happy" size={96} className="mx-auto" />
        <h1 className="mt-3 text-2xl font-bold">🎧 Hands-free review</h1>
        <p className="mt-2 text-muted">
          {items.length} phrases. I say the English, you say it in Spanish, and we keep going. Good for walks, cooking, the bus.
        </p>
        <button onClick={start} className="btn-3d mt-6 rounded-full bg-terra px-8 py-3 text-lg font-bold text-white">
          Start
        </button>
      </Shell>
    );
  }

  if (phase === "done") {
    const right = answers.filter((a) => a.score >= PASS_SCORE).length;
    return (
      <Shell>
        <Lola mood={right === answers.length && answers.length > 0 ? "shocked" : "proud"} size={96} className="mx-auto" />
        <h1 className="mt-3 text-2xl font-bold">¡Terminado!</h1>
        <p className="mt-2 text-muted">
          {answers.length ? `${right} of ${answers.length} right out loud.` : "Nothing heard this time. Try somewhere a bit quieter."}
        </p>
        <FinishLink href="/" waitFor={() => finishSaved.current} className="btn-3d mt-6 inline-block rounded-full bg-terra px-8 py-3 font-bold text-white">
          Continue
        </FinishLink>
      </Shell>
    );
  }

  const item = items[index];
  return (
    <div>
      <header className="flex items-center gap-3">
        <button onClick={endNow} className="text-2xl leading-none text-muted" aria-label="End">
          ✕
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line">
          <div className="progress-fill h-full rounded-full bg-olive" style={{ width: `${Math.max(4, (index / items.length) * 100)}%` }} />
        </div>
        <span className="text-sm text-muted">
          {index + 1}/{items.length}
        </span>
      </header>

      <section key={index} className="card anim-card-in mt-6 p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">Say it in Spanish</p>
        <p className="mt-2 text-2xl font-bold">“{item.en}”</p>
        {(phase === "feedback" || phase === "paused") && <p className="anim-pop mt-4 text-2xl font-bold text-olive">{item.es}</p>}
        {last && (
          <p className={`mt-2 text-sm font-semibold ${last.score >= PASS_SCORE ? "text-olive" : "text-terra"}`}>
            You said “{last.said}” · {last.score}%
          </p>
        )}
      </section>

      <div className="mt-8 flex flex-col items-center">
        <span
          className={`flex h-24 w-24 items-center justify-center rounded-full text-4xl text-white ${phase === "listening" ? "listening bg-terra" : "bg-muted"}`}
          aria-hidden
        >
          {phase === "prompt" ? "🗣️" : phase === "listening" ? "🎤" : phase === "paused" ? "⏸" : "👂"}
        </span>
        <MicFeedback listening={state === "listening"} mode={mode} interim={interim} level={level} className="mt-3" />
        <p className="mt-2 text-sm text-muted">
          {phase === "prompt" ? "Lola is speaking…" : phase === "listening" ? "Your turn: speak now" : phase === "paused" ? "Paused" : "Listen…"}
        </p>
        {phase === "paused" ? (
          <button onClick={() => run(index)} className="btn-3d mt-5 rounded-full bg-terra px-6 py-2.5 font-semibold text-white">
            ▶ Resume
          </button>
        ) : (
          <button onClick={pause} className="btn-3d mt-5 rounded-full border border-line bg-card px-6 py-2.5 font-semibold">
            ⏸ Pause
          </button>
        )}
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="card anim-pop mt-8 p-6 text-center">{children}</div>;
}
