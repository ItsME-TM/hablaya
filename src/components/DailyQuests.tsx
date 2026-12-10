"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/lazy";
import { localDay } from "@/lib/progress";
import { allQuestsDone, questProgress, questStatsFrom, questsFor, type QuestStats } from "@/lib/daily";
import { QUEST_CHEST_GEMS } from "@/lib/rewards";
import { celebrateNow } from "@/lib/celebrate";
import { sfx } from "@/lib/sfx";

const LINKS: Record<keyof QuestStats, string> = {
  xp: "/learn",
  minutes: "/learn",
  lessons: "/learn",
  games: "/games",
  stories: "/stories",
  reviews: "/review",
  talks: "/talk",
};

type Chest = "unknown" | "closed" | "opening" | "opened";

/**
 * Today's 3 quests with progress, and a chest of gems once all three are done. Loaded in the browser so
 * "today" is the learner's own day (midnight in their time zone), not the server's.
 * `chestReady` = migration 0005 is in (otherwise there's no chest to open).
 */
export function DailyQuests({ chestReady = false }: { chestReady?: boolean }) {
  const router = useRouter();
  const [day] = useState(localDay);
  const [stats, setStats] = useState<QuestStats | null>(null);
  const [chest, setChest] = useState<Chest>("unknown");
  const [chestError, setChestError] = useState<string | null>(null);
  const quests = questsFor(day);

  useEffect(() => {
    let cancelled = false;
    supabaseClient().then((supabase) => {
      if (!cancelled) loadQuests(supabase);
    });
    return () => {
      cancelled = true;
    };
  }, [day, chestReady]);

  function loadQuests(supabase: Awaited<ReturnType<typeof supabaseClient>>) {
    const since = localMidnight().toISOString();
    Promise.all([
      supabase.from("daily_activity").select("xp, seconds, lessons").eq("day", day).maybeSingle(),
      supabase.from("sessions").select("kind").gte("started_at", since),
      supabase.from("conversations").select("*", { count: "exact", head: true }).gte("updated_at", since),
    ]).then(([{ data: activity }, { data: sessions }, { count: talks }]) => {
      setStats(questStatsFrom({ activity, sessionKinds: (sessions ?? []).map((s) => s.kind as string), talks: talks ?? 0 }));
    });
    if (chestReady) {
      supabase
        .from("reward_claims")
        .select("claim_key")
        .eq("kind", "quest_chest")
        .eq("claim_key", day)
        .maybeSingle()
        .then(({ data, error }) => setChest(error ? "unknown" : data ? "opened" : "closed"));
    }
  }

  const allDone = !!stats && allQuestsDone(quests, stats);

  async function openChest() {
    setChest("opening");
    setChestError(null);
    const res = await fetch("/api/quests/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, midnight: localMidnight().toISOString() }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) {
      setChest(res?.status === 409 ? "opened" : "closed");
      setChestError(data?.error ?? "Couldn't open the chest. Try again.");
      sfx.wrong();
      return;
    }
    setChest("opened");
    celebrateNow([{ kind: "reward", emoji: "🎁", title: "Quest chest!", detail: "All three quests done today. ¡Qué bien!", gems: data.gems ?? QUEST_CHEST_GEMS }]);
    router.refresh(); // the 💎 chip on Home
  }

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
                <span className="text-xs tabular-nums text-muted">{p ? `${p.value}/${q.target}` : "…"}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {chestReady && chest !== "unknown" && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-lavender/10 p-3">
          <span className={`text-3xl ${allDone && chest === "closed" ? "anim-bob" : chest === "opened" ? "" : "opacity-50 grayscale"}`}>
            {chest === "opened" ? "📭" : "🎁"}
          </span>
          <p className="flex-1 text-sm">
            {chest === "opened"
              ? "Chest opened. New quests tomorrow!"
              : allDone
                ? `Your chest is ready: 💎 ${QUEST_CHEST_GEMS} inside.`
                : "Finish all three quests to open today's chest."}
            {chestError && <span className="block text-xs text-terra">{chestError}</span>}
          </p>
          {allDone && chest !== "opened" && (
            <button
              onClick={openChest}
              disabled={chest === "opening"}
              className="btn-3d shrink-0 rounded-full bg-lavender px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {chest === "opening" ? "…" : "Open"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function localMidnight(): Date {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  return midnight;
}
