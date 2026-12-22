"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FinishLink } from "@/components/FinishLink";
import { useRouter } from "next/navigation";
import type { Story } from "@/data/stories";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { XP, localDay } from "@/lib/progress";
import { celebrateFinish, type FinishReply } from "@/lib/celebrate";
import { sendOrQueue } from "@/lib/outbox";
import { Lola } from "@/components/Lola";
import { TapText } from "@/components/TapText";
import { useFocusMode } from "@/lib/focusMode";

/** Plays a story line by line (spoken), with comprehension questions in between. */
export function StoryPlayer({ story }: { story: Story }) {
  const router = useRouter();
  const [shown, setShown] = useState(1);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showEn, setShowEn] = useState(false);
  const [finished, setFinished] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  const startedAt = useRef(Date.now());
  const bottom = useRef<HTMLDivElement>(null);
  const finishSaved = useRef<Promise<void> | null>(null);

  const lastLine = shown - 1;
  const qIndex = story.questions.findIndex((q) => q.afterLine === lastLine);
  const question = qIndex >= 0 ? story.questions[qIndex] : null;
  const waitingOnQuestion = question !== null && answers[qIndex] === undefined;
  const atEnd = shown >= story.lines.length;

  useFocusMode(true);

  useEffect(() => {
    speak(story.lines[shown - 1].es);
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [shown, story]);

  function answer(i: number) {
    if (!question || answers[qIndex] !== undefined) return;
    setAnswers((a) => ({ ...a, [qIndex]: i }));
    if (i === question.answer) sfx.correct();
    else sfx.wrong();
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }

  function next() {
    if (!atEnd) return setShown((n) => n + 1);
    setFinished(true);
    sfx.complete();
    const scores = story.questions.map((q, i) => (answers[i] === q.answer ? 100 : 0));
    // Show the XP straight away; the server confirms it (or it's queued when offline).
    setXp(XP.storyBonus);
    finishSaved.current = sendOrQueue<{ xp?: number } & FinishReply>("/api/progress", {
      kind: "story",
      slug: story.id,
      scores,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
      day: localDay(),
      hour: new Date().getHours(),
    }).then(({ status, data }) => {
      if (status === "sent" && typeof data?.xp === "number") setXp(data.xp);
      if (status === "sent") celebrateFinish(data);
      if (status === "sent") router.refresh(); // offline it would reload the page and lose this screen
    });
  }

  if (finished) {
    const right = story.questions.filter((q, i) => answers[i] === q.answer).length;
    return (
      <div className="anim-pop mt-8 text-center">
        <Lola mood={right === story.questions.length ? "shocked" : "proud"} size={110} className="mx-auto" />
        <h2 className="mt-3 text-2xl font-bold">Story done! {story.emoji}</h2>
        <p className="mt-1 text-muted">
          {right}/{story.questions.length} questions right{xp !== null ? ` · +${xp} XP` : ""}
        </p>
        <FinishLink
          href="/stories"
          waitFor={() => finishSaved.current}
          className="btn-3d mt-6 block rounded-2xl bg-terra py-3 font-semibold text-white"
        >
          Continue
        </FinishLink>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <header className="flex items-center gap-3">
        <Link href="/stories" className="text-2xl leading-none text-muted" aria-label="Quit">
          ✕
        </Link>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-olive transition-all duration-500" style={{ width: `${(shown / story.lines.length) * 100}%` }} />
        </div>
        <button onClick={() => setShowEn((v) => !v)} className="text-sm text-terra">
          {showEn ? "Hide EN" : "EN"}
        </button>
      </header>
      <h1 className="mt-3 text-lg font-semibold">
        {story.emoji} {story.title}
      </h1>
      <p className="text-xs text-muted">Tap any word to see what it means.</p>

      <ol className="mt-4 grid gap-3">
        {story.lines.slice(0, shown).map((l, i) => {
          const isLola = l.speaker === "Lola";
          return (
            <li key={i} className="anim-card-in flex items-start gap-2">
              {isLola ? (
                <Lola size={36} mood="happy" className="shrink-0" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-line text-sm font-bold">{l.speaker[0]}</span>
              )}
              <div className="card flex flex-1 items-start gap-2 py-2.5 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-muted">{l.speaker}</p>
                  <p>
                    <TapText text={l.es} />
                  </p>
                  {showEn && <p className="mt-1 text-sm text-muted">{l.en}</p>}
                </div>
                <button onClick={() => speak(l.es)} aria-label={`Hear ${l.speaker}'s line`} className="shrink-0 rounded-full p-2 text-xl leading-none">
                  🔊
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {question && (
        <section className="card anim-pop mt-5 p-4">
          <p className="font-semibold">{question.prompt}</p>
          <div className="mt-3 grid gap-2">
            {question.options.map((o, i) => {
              const picked = answers[qIndex];
              const isAnswered = picked !== undefined;
              const right = isAnswered && i === question.answer;
              const wrong = isAnswered && picked === i && i !== question.answer;
              return (
                <button
                  key={o}
                  disabled={isAnswered}
                  onClick={() => answer(i)}
                  className={`btn-3d rounded-2xl border-2 bg-card p-3 text-left font-medium ${
                    right ? "border-olive text-olive" : wrong ? "anim-shake border-terra text-terra" : "border-line"
                  }`}
                >
                  {o}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div ref={bottom} />

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
        <div className="mx-auto max-w-md px-4 pt-3 md:max-w-2xl lg:max-w-3xl">
          <button
            disabled={waitingOnQuestion}
            onClick={next}
            className="btn-3d w-full rounded-2xl bg-terra py-3 font-semibold text-white disabled:opacity-40"
          >
            {waitingOnQuestion ? "Answer the question" : atEnd ? "Finish" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
