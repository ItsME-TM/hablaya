"use client";
import { useEffect, useState } from "react";
import { localDay } from "@/lib/progress";
import { Lola } from "@/components/Lola";

const KEY = "hablaya-roast";
const FALLBACK = "Practise today. I'll know if you don't.";

function readCached(): { day: string; roast: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && typeof v.roast === "string" ? v : null;
  } catch {
    return null;
  }
}

/**
 * Lola's line of the day. Shows the last saved line instantly (stale-while-revalidate),
 * then fetches today's in the background so Home never waits on the AI.
 */
export function LolaRoast() {
  const [line, setLine] = useState<string | null>(null);

  useEffect(() => {
    const day = localDay();
    const cached = readCached();
    if (cached) setLine(cached.roast);
    if (cached?.day === day) return; // already have today's line

    let cancelled = false;
    fetch(`/api/roast?day=${day}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const roast = typeof d?.roast === "string" ? d.roast : null;
        if (roast) {
          setLine(roast);
          if (!d.fallback) {
            try {
              localStorage.setItem(KEY, JSON.stringify({ day, roast }));
            } catch {}
          }
        } else if (!cached) setLine(FALLBACK);
      })
      .catch(() => !cancelled && !cached && setLine(FALLBACK));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="card mt-4 flex items-start gap-3 p-4">
      <Lola mood={line ? "smug" : "thinking"} size={52} className="shrink-0" />
      <div className="flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Profe Lola says</p>
        {line ? (
          <p key={line} className="anim-text-reveal mt-1">
            {line}
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-2/3" />
          </div>
        )}
      </div>
    </section>
  );
}
