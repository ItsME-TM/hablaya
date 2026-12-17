import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { STORIES } from "@/data/stories";
import { SECTIONS } from "@/data/lessons";

export default async function StoriesPage() {
  const supabase = await getClient();
  const { data } = await supabase.from("lesson_progress").select("lesson_slug, crowns").like("lesson_slug", "story:%");
  const done = new Map((data ?? []).map((r) => [(r.lesson_slug as string).slice(6), r.crowns as number]));

  // Group by level, in path order (level = section).
  const levels = SECTIONS.map((s) => ({ section: s, stories: STORIES.filter((st) => st.level === s.id) })).filter((g) => g.stories.length);

  return (
    <div>
      <h1 className="text-2xl font-bold">Stories</h1>
      <p className="text-sm text-muted">
        Short scenes. Listen, read, answer. +15 XP each · {done.size}/{STORIES.length} read
      </p>
      {levels.map(({ section, stories }) => (
        <section key={section.id} className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
            Level {section.id} · {section.title} <span className="text-terra">{section.cefr}</span>
          </h2>
          <ul className="mt-2 grid gap-3 md:grid-cols-2">
            {stories.map((s) => (
              <li key={s.id}>
                <Link href={`/stories/${s.id}`} className="card flex h-full items-center gap-4 p-4">
                  <span className="text-4xl">{s.emoji}</span>
                  <div className="flex-1">
                    <p className="font-semibold">{s.title}</p>
                    <p className="text-xs text-muted">
                      {s.lines.length} lines · {s.questions.length} questions
                    </p>
                  </div>
                  {done.has(s.id) ? <span className="text-olive">✓</span> : <span className="text-muted">›</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
