"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CONNECT_PROMPTS,
  CONNECT_WORDS,
  USE_IT_GOAL,
  emptyStore,
  explainsThisWeek,
  loadMethod,
  nextToExplain,
  saveMethod,
  today,
  usedKnownWords,
  weekStart,
  whyOfTheDay,
  type MethodStore,
} from "@/lib/method";
import { sfx } from "@/lib/sfx";
import { SpeakButton } from "@/components/SpeakButton";

/** The routine asks for an explanation three times a week, and three links in the weekly connection hour. */
const EXPLAINS_PER_WEEK = 3;
const LINKS_PER_WEEK = 3;

type Props = {
  reachedUnit: number;
  known: string[];
  nextLesson: { slug: string; title: string; emoji: string } | null;
  dueCount: number;
};

/** The daily and weekly routine from "The Linked Mind". Self-check notes are kept on this device. */
export function MethodClient({ reachedUnit, known, nextLesson, dueCount }: Props) {
  const [store, setStore] = useState<MethodStore>(emptyStore);
  const [day, setDay] = useState(""); // set after mount, so server and browser render the same first frame
  const knownSet = useMemo(() => new Set(known), [known]);

  useEffect(() => {
    setStore(loadMethod());
    setDay(today());
  }, []);

  function update(change: (current: MethodStore) => MethodStore) {
    setStore((current) => {
      const next = change(current);
      saveMethod(next);
      return next;
    });
  }

  if (!day) return <div className="skeleton mt-4 h-96 rounded-2xl" />;

  const week = weekStart(day);
  const why = whyOfTheDay(day, reachedUnit);
  const whyDone = store.whyDay === day;
  const journal = store.journal[week] ?? "";
  const used = usedKnownWords(journal, knownSet);
  const links = store.connections[week] ?? [];
  const linksDone = links.filter((link) => link.trim()).length;
  const explainedCount = explainsThisWeek(store, day);

  return (
    <div className="mt-4 flex min-w-0 flex-col gap-4">
      {/* ---------- Every day ---------- */}
      <section className="card p-4">
        <h2 className="text-lg font-bold">☀️ Every day</h2>
        <ol className="mt-3 flex flex-col gap-3">
          <Step done={false} number={1} title="Learn one new piece">
            {nextLesson ? (
              <Link href={`/learn/${nextLesson.slug}`} className="btn-3d mt-2 inline-block rounded-full bg-terra px-4 py-2 text-sm font-bold text-white">
                {nextLesson.emoji} {nextLesson.title}
              </Link>
            ) : (
              <p className="text-sm text-muted">You&apos;ve finished the path. Pick any lesson for a Legendary run.</p>
            )}
          </Step>
          <Step done={dueCount === 0} number={2} title="Recall, don't reread: do your spaced reviews">
            {dueCount > 0 ? (
              <Link href="/review" className="btn-3d mt-2 inline-block rounded-full bg-sky px-4 py-2 text-sm font-bold text-white">
                🔁 {dueCount} due now
              </Link>
            ) : (
              <p className="text-sm text-muted">Nothing due. Your next reviews come back on their own: 1 day, 3 days, a week, a month…</p>
            )}
          </Step>
          <Step done={whyDone} number={3} title="Ask one why">
            <div className="mt-2 rounded-2xl bg-line/50 p-3">
              <p className="font-semibold">
                🤔 {why.title}: why does it work like that?{" "}
                <span className="text-xs font-normal text-muted">(Unit {why.unit})</span>
              </p>
              {whyDone ? (
                <p className="anim-rise mt-2 text-sm leading-relaxed">{why.body}</p>
              ) : (
                <button
                  onClick={() => {
                    sfx.tap();
                    update((current) => ({ ...current, whyDay: day }));
                  }}
                  className="mt-2 text-sm font-bold text-terra"
                >
                  Think of your answer first, then tap to check →
                </button>
              )}
            </div>
          </Step>
        </ol>
      </section>

      {/* ---------- Explain it simply ---------- */}
      <section id="explain" className="card scroll-mt-4 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">🧒 Explain it simply</h2>
          <p className="shrink-0 text-sm font-semibold text-muted">
            {Math.min(explainedCount, EXPLAINS_PER_WEEK)}/{EXPLAINS_PER_WEEK} this week
          </p>
        </div>
        <p className="mt-1 text-sm text-muted">
          Explain it as if to a 12-year-old. Where you get stuck, you&apos;ve found a gap. Gaps come back here until they&apos;re clear.
        </p>
        <ExplainCard store={store} reachedUnit={reachedUnit} day={day} onUpdate={update} />
      </section>

      {/* ---------- Use it ---------- */}
      <section id="use" className="card scroll-mt-4 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">✍️ Use it (weekly)</h2>
          <p className={`shrink-0 text-sm font-bold ${used.length >= USE_IT_GOAL ? "text-olive" : "text-muted"}`}>
            {used.length}/{USE_IT_GOAL} words {used.length >= USE_IT_GOAL ? "✓" : ""}
          </p>
        </div>
        <p className="mt-1 text-sm text-muted">
          Write your plan for today or this week in Spanish. Use it early, even badly: every word you&apos;ve learned counts.
        </p>
        <textarea
          value={journal}
          onChange={(event) => {
            const text = event.target.value;
            update((current) => ({ ...current, journal: { ...current.journal, [week]: text } }));
          }}
          rows={5}
          lang="es"
          placeholder="Hoy voy a trabajar. Por la tarde quiero estudiar español…"
          className="mt-3 w-full rounded-2xl border border-line bg-card p-3 text-base"
        />
        {used.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {used.map((word) => (
              <span key={word} className="anim-pop rounded-full bg-olive/15 px-2.5 py-0.5 text-xs font-semibold text-olive">
                {word}
              </span>
            ))}
          </p>
        )}
      </section>

      {/* ---------- Connect ---------- */}
      <section id="connect" className="card scroll-mt-4 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">🕸️ Connect (weekly)</h2>
          <p className={`shrink-0 text-sm font-bold ${linksDone >= LINKS_PER_WEEK ? "text-olive" : "text-muted"}`}>
            {linksDone}/{LINKS_PER_WEEK} links
          </p>
        </div>
        <p className="mt-1 text-sm text-muted">Write three links between Spanish and things you already know: code, systems, money, markets.</p>
        <div className="mt-3 flex flex-col gap-2">
          {Array.from({ length: LINKS_PER_WEEK }, (_, index) => (
            <input
              key={index}
              value={links[index] ?? ""}
              onChange={(event) => {
                const text = event.target.value;
                update((current) => {
                  const list = [...(current.connections[week] ?? [])];
                  list[index] = text;
                  return { ...current, connections: { ...current.connections, [week]: list } };
                });
              }}
              placeholder={CONNECT_PROMPTS[(index + Number(week.slice(-2))) % CONNECT_PROMPTS.length]}
              className="w-full min-w-0 rounded-xl border border-line bg-card px-3 py-2 text-sm"
            />
          ))}
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-bold text-terra">Spanish for tech, money and markets</summary>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {CONNECT_WORDS.map((word) => (
              <li key={word.es} className="rounded-xl bg-line/50 px-3 py-2">
                <SpeakButton es={word.es} en={`${word.en} · 🪝 ${word.hook}`} />
              </li>
            ))}
          </ul>
        </details>
      </section>

      {/* ---------- Monthly + traps ---------- */}
      <section className="card p-4">
        <h2 className="text-lg font-bold">🗓️ Monthly</h2>
        <p className="mt-1 text-sm text-muted">Redraw the big-picture map from memory and compare it with last month.</p>
        <Link href="/learn/map" className="btn-3d mt-3 inline-block rounded-full border border-line bg-card px-4 py-2 text-sm font-bold">
          🗺️ Open the map of Spanish
        </Link>
      </section>

      <section className="rounded-2xl border border-dashed border-line p-4 text-sm">
        <h2 className="font-bold">🚫 Traps to avoid</h2>
        <ul className="mt-2 list-disc pl-5 text-muted">
          <li>Rereading phrase lists. Close them and recall instead.</li>
          <li>Learning words with no &quot;why&quot;. Open the unit guide.</li>
          <li>Waiting to feel ready. Write your journal now, mistakes and all.</li>
        </ul>
      </section>
    </div>
  );
}

function Step({ number, title, done, children }: { number: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <li className="flex min-w-0 gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          done ? "bg-olive text-white" : "bg-line text-muted"
        }`}
      >
        {done ? "✓" : number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {children}
      </div>
    </li>
  );
}

/** Feynman: write your explanation, compare it with the guide, mark it clear or a gap. */
function ExplainCard({
  store,
  reachedUnit,
  day,
  onUpdate,
}: {
  store: MethodStore;
  reachedUnit: number;
  day: string;
  onUpdate: (change: (current: MethodStore) => MethodStore) => void;
}) {
  const card = nextToExplain(store, reachedUnit);
  const [draft, setDraft] = useState("");
  const [compared, setCompared] = useState(false);

  if (!card) {
    return <p className="mt-3 text-sm font-semibold text-olive">You&apos;ve explained every tip you&apos;ve reached. ¡Increíble!</p>;
  }

  function judge(result: "clear" | "gap") {
    if (!card) return;
    const key = card.key;
    if (result === "clear") sfx.correct(1);
    else sfx.tap();
    onUpdate((current) => ({
      ...current,
      explained: { ...current.explained, [key]: result },
      explainDays: current.explainDays.includes(day) ? current.explainDays : [...current.explainDays, day].slice(-60),
    }));
    setDraft("");
    setCompared(false);
  }

  const isGap = store.explained[card.key] === "gap";
  return (
    <div key={card.key} className="anim-rise mt-3 rounded-2xl bg-line/50 p-3">
      <p className="font-semibold">
        {isGap ? "🔁 Back again: " : ""}Explain “{card.title}” <span className="text-xs font-normal text-muted">(Unit {card.unit})</span>
      </p>
      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        rows={3}
        placeholder="In my own words, with my own example…"
        className="mt-2 w-full rounded-xl border border-line bg-card p-3 text-base"
      />
      {compared ? (
        <div className="anim-rise">
          <p className="mt-2 text-sm leading-relaxed">
            <b>The guide says:</b> {card.body}
          </p>
          <p className="mt-2 text-sm text-muted">Did your explanation cover it, with an example of your own?</p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => judge("clear")} className="btn-3d flex-1 rounded-full bg-olive py-2 text-sm font-bold text-white">
              Yes, clear ✓
            </button>
            <button onClick={() => judge("gap")} className="btn-3d flex-1 rounded-full border border-line bg-card py-2 text-sm font-semibold">
              Found a gap
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setCompared(true)}
          disabled={draft.trim().length < 10}
          className="btn-3d mt-2 w-full rounded-full bg-terra py-2 text-sm font-bold text-white disabled:opacity-40"
        >
          Compare with the guide
        </button>
      )}
    </div>
  );
}
