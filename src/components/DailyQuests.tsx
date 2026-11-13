"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { localDay } from "@/lib/progress";
import { questProgress, questsFor, type QuestStats } from "@/lib/daily";

const LINKS: Record<keyof QuestStats, string> = {
  xp: "/learn",
  minutes: "/learn",
  lessons: "/learn",
  games: "/games",
  stories: "/stories",
  reviews: "/review",
  talks: "/talk",
};

/**
 * Today's 3 quests with progress. Loaded in the browser so "today" is the learner's own day
 * (midnight in their time zone), not the server's.
 */
export function DailyQuests() {
  const [day] = useState(localDay);
  const [stats, setStats] = useState<QuestStats | null>(null);
  const quests = questsFor(day);

  useEffect(() => {
    const supabase = createClient();
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const since = midnight.toISOString();
    Promise.all([
      supabase.from("daily_activity").select("xp, seconds, lessons").eq("day", day).maybeSingle(),
      supabase.from("sessions").select("kind").gte("started_at", since),
      supabase.from("conversations").select("*", { count: "exact", head: true }).gte("updated_at", since),
    ]).then(([{ data: a }, { data: sessions }, { count: talks }]) => {
      const kinds = (sessions ?? []).map((s) => s.kind as string);
      const count = (k: string) => kinds.filter((x) => x === k).length;
      setStats({
        xp: a?.xp ?? 0,
        minutes: Math.floor((a?.seconds ?? 0) / 60),
        lessons: a?.lessons ?? 0,
        games: count("game"),
        stories: count("story"),
        reviews: count("review"),
        talks: talks ?? 0,
      });
    });
  }, [day]);

  const allDone = !!stats && quests.every((q) => questProgress(q, stats).done);

  return (
    <section className="card mt-4 p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Daily quests</p>
        <p className="text-xs text-muted">{allDone ? "🎁 All done today!" : "New quests every day"}</p>
      </div>
      <ul className="mt-3 grid gap-3 md:grid-cols-3">
        {quests.map((q) => {
          const p = stats ? questProgress(q, stats) : null;
          return (
            <li key={q.id}>
              <Link href={LINKS[q.stat]} className={`flex items-center gap-3 rounded-2xl p-2 ${p?.done ? "bg-olive/10" : "hover:bg-line/40"}`}>
                <span className="text-2xl">{p?.done ? "✅" : q.emoji}</span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{q.title}</span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-line">
                    <span
                      className={`block h-full rounded-full transition-all duration-700 ${p?.done ? "bg-olive" : "bg-saffron"}`}
                      style={{ width: `${p?.pct ?? 0}%` }}
                    />
                  </span>
                </span>
                <span className="text-xs tabular-nums text-muted">
                  {p ? `${p.value}/${q.target}` : "…"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
