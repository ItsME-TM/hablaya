import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { LESSONS, SECTIONS, UNITS, type Lesson } from "@/data/lessons";
import { getAiLessons } from "@/lib/lessonSource";
import { AiLessonForm } from "@/components/AiLessonForm";
import { Lola } from "@/components/Lola";
import { PathNodeLink } from "@/components/PathNodeLink";
import { LazyDetails } from "@/components/LazyDetails";
import { OfflineLessons } from "@/components/OfflineLessons";
import { currentUnit } from "@/lib/jump";

/** Lessons ahead of the learner kept on the device for offline use. */
const OFFLINE_LESSONS_AHEAD = 5;

// Zig-zag offsets (px) for path nodes, like a winding trail. Applied with `left`, not a transform,
// so a node's preview card can sit above the nodes after it.
const OFFSETS = [0, 44, 66, 44, 0, -44, -66, -44];

type Node = { lesson: Lesson; crowns: number; legendary: boolean; state: "done" | "current" | "locked" };
type ProgressRow = { lesson_slug: string; crowns: number; legendary?: boolean };

export default async function LearnPage() {
  const supabase = await getClient();
  const [progress, aiLessons] = await Promise.all([loadProgress(supabase), getAiLessons(supabase)]);
  const crowns = new Map(progress.map((p) => [p.lesson_slug, p.crowns]));
  const doneSlugs = progress.filter((p) => p.crowns > 0).map((p) => p.lesson_slug);
  const unitNow = currentUnit(doneSlugs);
  /** Units the learner can jump to: later units in the section they're in now. */
  const canJumpTo = (unitIndex: number) =>
    unitNow !== null && unitIndex > unitNow && UNITS[unitIndex].section === UNITS[unitNow].section;
  const doneSet = new Set(doneSlugs);
  const offlineSlugs = LESSONS.filter((l) => !doneSet.has(l.slug))
    .slice(0, OFFLINE_LESSONS_AHEAD)
    .map((l) => l.slug);
  const legendary = new Set(progress.filter((p) => p.legendary).map((p) => p.lesson_slug));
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
          if (c > 0) return { lesson, crowns: c, legendary: legendary.has(lesson.slug), state: "done" };
          if (!foundCurrent) {
            foundCurrent = true;
            return { lesson, crowns: 0, legendary: false, state: "current" };
          }
          return { lesson, crowns: 0, legendary: false, state: "locked" };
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
    return { lesson, crowns: c, legendary: legendary.has(lesson.slug), state: c > 0 ? "done" : "current" };
  });
  const anyDone = progress.length > 0;
  const doneTotal = sections.reduce((n, s) => n + s.done, 0);
  const now = sections.find((s) => s.state === "current");

  return (
    <div>
      <OfflineLessons slugs={offlineSlugs} />
      <h1 className="text-2xl font-bold">Learn</h1>
      <p className="text-sm text-muted">Follow the path. Say every phrase out loud.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link href="/learn/map" className="card btn-3d flex min-w-0 items-center gap-2 p-3 text-sm font-semibold">
          <span className="text-xl" aria-hidden>🗺️</span>
          <span className="min-w-0">Map of Spanish</span>
        </Link>
        <Link href="/method" className="card btn-3d flex min-w-0 items-center gap-2 p-3 text-sm font-semibold">
          <span className="text-xl" aria-hidden>🧠</span>
          <span className="min-w-0">My method</span>
        </Link>
      </div>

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
        <Link href="/learn/placement" className="more-link card mt-4 flex items-center gap-3 p-4">
          <span className="text-3xl">🎯</span>
          <div className="flex-1">
            <p className="font-semibold">Already know some Spanish?</p>
            <p className="text-sm text-muted">Take a 5-minute placement test and skip ahead.</p>
          </div>
          <span className="more-arrow text-muted">›</span>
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
          // Finished sections stay collapsed (and unbuilt until opened) so the current one is near the top.
          <LazyDetails
            key={s.id}
            open={s.state === "current"}
            className="mt-6"
            summary={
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
            }
          >
            {s.units.map((u) => {
              const unitIndex = UNITS.findIndex((x) => x.title === u.title);
              return (
                <PathUnit
                  key={u.title}
                  title={u.title}
                  color={u.color}
                  nodes={u.nodes}
                  guide={unitIndex + 1}
                  jumpTo={canJumpTo(unitIndex) ? unitIndex + 1 : undefined}
                />
              );
            })}
          </LazyDetails>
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

      <Link href="/stories" className="more-link card mt-4 flex items-center gap-3 p-4">
        <span className="text-3xl">📖</span>
        <div className="flex-1">
          <p className="font-semibold">Stories</p>
          <p className="text-sm text-muted">Short scenes to read and listen to, with quick questions.</p>
        </div>
        <span className="more-arrow text-muted">›</span>
      </Link>
    </div>
  );
}

/** Path progress. Falls back to the columns before migration 0004 (no `legendary`) so the path still loads. */
async function loadProgress(supabase: Awaited<ReturnType<typeof getClient>>): Promise<ProgressRow[]> {
  const withLegendary = await supabase.from("lesson_progress").select("lesson_slug, crowns, legendary");
  if (!withLegendary.error) return (withLegendary.data ?? []) as ProgressRow[];
  const basic = await supabase.from("lesson_progress").select("lesson_slug, crowns");
  return (basic.data ?? []) as ProgressRow[];
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-olive" style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
    </div>
  );
}

function PathUnit({ title, color, nodes, guide, jumpTo }: { title: string; color: string; nodes: Node[]; guide?: number; jumpTo?: number }) {
  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl px-4 py-3 font-bold text-white" style={{ background: color }}>
        <span>{title}</span>
        <span className="flex shrink-0 gap-2">
          {jumpTo ? (
            <Link href={`/learn/jump/${jumpTo}`} className="rounded-full bg-white/20 px-3 py-1 text-sm hover:bg-white/30">
              ⏩ Jump here
            </Link>
          ) : null}
          {guide ? (
            <Link href={`/learn/guide/${guide}`} className="rounded-full bg-white/20 px-3 py-1 text-sm hover:bg-white/30">
              📘 Guide
            </Link>
          ) : null}
        </span>
      </div>
      <ol className="mt-6 flex flex-col items-center gap-5">
        {nodes.map((n, i) => (
          <li key={n.lesson.slug} style={{ left: OFFSETS[i % OFFSETS.length] }} className="relative flex flex-col items-center">
            <PathNode node={n} color={color} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function PathNode({ node, color }: { node: Node; color: string }) {
  const { lesson, crowns, legendary, state } = node;
  return (
    <PathNodeLink
      legendary={legendary}
      slug={lesson.slug}
      title={lesson.title}
      emoji={lesson.emoji}
      phrases={lesson.items.length}
      crowns={crowns}
      state={state}
      color={color}
    />
  );
}
