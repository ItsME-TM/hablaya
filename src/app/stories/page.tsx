import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { STORIES } from "@/data/stories";

export default async function StoriesPage() {
  const { supabase } = await getUser();
  const { data } = await supabase.from("lesson_progress").select("lesson_slug, crowns").like("lesson_slug", "story:%");
  const done = new Map((data ?? []).map((r) => [(r.lesson_slug as string).slice(6), r.crowns as number]));

  return (
    <div>
      <h1 className="text-2xl font-bold">Stories</h1>
      <p className="text-sm text-muted">Short scenes. Listen, read, answer. +15 XP each.</p>
      <ul className="mt-5 grid gap-3">
        {STORIES.map((s) => (
          <li key={s.id}>
            <Link href={`/stories/${s.id}`} className="card flex items-center gap-4 p-4">
              <span className="text-4xl">{s.emoji}</span>
              <div className="flex-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-xs text-muted">{s.lines.length} lines · {s.questions.length} questions</p>
              </div>
              {done.has(s.id) ? <span className="text-olive">✓</span> : <span className="text-muted">›</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
