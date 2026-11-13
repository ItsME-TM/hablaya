import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { LESSONS, SECTIONS, UNITS, type Lesson } from "@/data/lessons";
import { getAiLessons } from "@/lib/lessonSource";
import { AiLessonForm } from "@/components/AiLessonForm";
import { Lola } from "@/components/Lola";

// Zig-zag offsets (px) for path nodes, like a winding trail.
const OFFSETS = [0, 44, 66, 44, 0, -44, -66, -44];

type Node = { lesson: Lesson; crowns: number; state: "done" | "current" | "locked" };

export default async function LearnPage() {
  const { supabase } = await getUser();
  const [{ data: progress }, aiLessons] = await Promise.all([
    supabase.from("lesson_progress").select("lesson_slug, crowns"),
    getAiLessons(supabase),
  ]);
  const crowns = new Map((progress ?? []).map((p) => [p.lesson_slug as string, p.crowns as number]));
  const bySlug = new Map(LESSONS.map((l) => [l.slug, l]));

  // The first unfinished lesson on the path is "current"; everything after it is locked.
  let foundCurrent = false;
  const sections = SECTIONS.map((s) => {
    const units = s.units.map((u) => ({
      ...u,
      nodes: u.slugs
        .map((slug) => bySlug.get(slug))
        .filter((l): l is Lesson => !!l)
        .map((lesson): Node => {
          const c = crowns.get(lesson.slug) ?? 0;
          if (c > 0) return { lesson, crowns: c, state: "done" };
          if (!foundCurrent) {
            foundCurrent = true;
            return { lesson, crowns: 0, state: "current" };
          }
          return { lesson, crowns: 0, state: "locked" };
        }),
    }));
    const nodes = units.flatMap((u) => u.nodes);
    const done = nodes.filter((n) => n.state === "done").length;
    const state: "done" | "current" | "locked" =
      done === nodes.length ? "done" : nodes.some((n) => n.state === "current") || done > 0 ? "current" : "locked";
    return { ...s, units, done, total: nodes.length, state };
  });
  const aiNodes: Node[] = aiLessons.map((lesson) => {
    const c = crowns.get(lesson.slug) ?? 0;
    return { lesson, crowns: c, state: c > 0 ? "done" : "current" };
  });
  const anyDone = (progress ?? []).length > 0;
  const doneTotal = sections.reduce((n, s) => n + s.done, 0);
  const now = sections.find((s) => s.state === "current");

  return (
    <div>
      <h1 className="text-2xl font-bold">Learn</h1>
      <p className="text-sm text-muted">Follow the path. Say every phrase out loud.</p>

      <section className="card mt-4 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-semibold">
            {now ? `Section ${now.id} · ${now.title}` : "Path complete 🎉"}
            {now && <span className="ml-2 text-xs font-bold text-terra">{now.cefr}</span>}
          </p>
          <p className="shrink-0 text-sm text-muted">
            {doneTotal} / {LESSONS.length} lessons
          </p>
        </div>
        <ProgressBar done={doneTotal} total={LESSONS.length} />
      </section>

      {!anyDone && (
        <Link href="/learn/placement" className="card mt-4 flex items-center gap-3 p-4">
          <span className="text-3xl">🎯</span>
          <div className="flex-1">
            <p className="font-semibold">Already know some Spanish?</p>
            <p className="text-sm text-muted">Take a 5-minute placement test and skip ahead.</p>
          </div>
          <span className="text-muted">›</span>
        </Link>
      )}

      {sections.map((s) =>
        s.state === "locked" ? (
          <section key={s.id} className="card mt-6 flex items-center gap-3 p-4 opacity-70">
            <span className="text-2xl">🔒</span>
            <div className="flex-1">
              <p className="font-semibold">
                Section {s.id} · {s.title} <span className="ml-1 text-xs font-bold text-muted">{s.cefr}</span>
              </p>
              <p className="text-sm text-muted">{s.blurb}</p>
              <p className="mt-1 text-xs text-muted">
                {s.units.length} units · {s.total} lessons · finish Section {s.id - 1} to unlock
              </p>
            </div>
          </section>
        ) : (
          // Finished sections stay collapsed so the current one is near the top; open them to practise again.
          <details key={s.id} open={s.state === "current"} className="mt-6">
            <summary className="card cursor-pointer list-none p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">
                  {s.state === "done" ? "✅ " : ""}Section {s.id} · {s.title}
                  <span className="ml-2 text-xs font-bold text-terra">{s.cefr}</span>
                </p>
                <p className="shrink-0 text-sm text-muted">
                  {s.done} / {s.total}
                </p>
              </div>
              <p className="mt-1 text-sm text-muted">{s.state === "done" ? "Tap to open and practise again." : s.blurb}</p>
              <ProgressBar done={s.done} total={s.total} />
            </summary>
            {s.units.map((u) => (
              <PathUnit key={u.title} title={u.title} color={u.color} nodes={u.nodes} guide={UNITS.findIndex((x) => x.title === u.title) + 1} />
            ))}
          </details>
        ),
      )}

      {aiNodes.length > 0 && <PathUnit title="✨ Your lessons" color="var(--color-saffron)" nodes={aiNodes} />}

      <section className="card mt-8 p-4">
        <div className="flex items-center gap-3">
          <Lola mood="thinking" size={48} />
          <div>
            <p className="font-semibold">Make a lesson with Lola</p>
            <p className="text-sm text-muted">Pick any topic. She&apos;ll judge it, then teach it.</p>
          </div>
        </div>
        <AiLessonForm />
      </section>

      <Link href="/stories" className="card mt-4 flex items-center gap-3 p-4">
        <span className="text-3xl">📖</span>
        <div className="flex-1">
          <p className="font-semibold">Stories</p>
          <p className="text-sm text-muted">Short scenes to read and listen to, with quick questions.</p>
        </div>
        <span className="text-muted">›</span>
      </Link>
    </div>
  );
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-olive" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
    </div>
  );
}

function PathUnit({ title, color, nodes, guide }: { title: string; color: string; nodes: Node[]; guide?: number }) {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 font-bold text-white" style={{ background: color }}>
        <span>{title}</span>
        {guide ? (
          <Link href={`/learn/guide/${guide}`} className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-sm hover:bg-white/30">
            📘 Guide
          </Link>
        ) : null}
      </div>
      <ol className="mt-6 flex flex-col items-center gap-5">
        {nodes.map((n, i) => (
          <li key={n.lesson.slug} style={{ transform: `translateX(${OFFSETS[i % OFFSETS.length]}px)` }} className="flex flex-col items-center">
            <PathNode node={n} color={color} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function PathNode({ node, color }: { node: Node; color: string }) {
  const { lesson, crowns, state } = node;
  const circle = (
    <span
      className={`btn-3d relative flex h-[72px] w-[72px] items-center justify-center rounded-full text-3xl ${state === "current" ? "listening" : ""}`}
      style={{
        background: state === "locked" ? "var(--color-line)" : state === "done" ? "var(--color-olive)" : color,
        filter: state === "locked" ? "grayscale(1)" : undefined,
      }}
    >
      {state === "locked" ? "🔒" : lesson.emoji}
      {crowns > 0 && (
        <span className="absolute -right-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full bg-saffron px-1 text-xs font-bold text-ink">
          👑{crowns}
        </span>
      )}
    </span>
  );

  return (
    <>
      {state === "current" && (
        <span className="anim-pop mb-2 rounded-xl border border-line bg-card px-3 py-1 text-xs font-bold uppercase tracking-wide text-terra">
          Start
        </span>
      )}
      {state === "locked" ? (
        <span aria-disabled className="opacity-70">
          {circle}
        </span>
      ) : (
        // The current lesson is the likely next tap, so fetch it fully in advance.
        <Link href={`/learn/${lesson.slug}`} aria-label={lesson.title} prefetch={state === "current" ? true : undefined}>
          {circle}
        </Link>
      )}
      <span className={`mt-2 text-sm font-semibold ${state === "locked" ? "text-muted" : ""}`}>{lesson.title}</span>
    </>
  );
}
