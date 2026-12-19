"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lola } from "@/components/Lola";
import { SwapText } from "@/components/Motion";

const IDEAS = ["At the airport", "Shopping for clothes", "Talking about family", "At the doctor"];

/** Shown one after another while the AI works, so a 5–10 s wait feels like progress. */
const STEPS = [
  "Judging your topic…",
  "Picking useful phrases…",
  "Writing the Spanish…",
  "Adding translations…",
  "Checking accents (twice)…",
  "Almost there. Don't rush art.",
];

/** Asks Lola (AI) to write a short lesson on any topic, then opens it. */
export function AiLessonForm() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Drive the step text and progress bar while waiting.
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Date.now() - start), 200);
    return () => clearInterval(id);
  }, [busy]);

  async function create(t: string) {
    if (!t.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/lessons/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: t.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lola couldn't write that one.");
      router.refresh(); // so the path shows the new lesson when you come back
      router.push(`/learn/${data.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  const step = STEPS[Math.min(STEPS.length - 1, Math.floor(elapsed / 1600))];
  // Approaches 92% but never finishes on its own; the real answer completes it.
  const pct = Math.round(92 * (1 - Math.exp(-elapsed / 4000)));

  return (
    <div className="mt-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create(topic);
        }}
      >
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          maxLength={60}
          placeholder="e.g. Ordering street tacos"
          disabled={busy}
          className="flex-1 rounded-full border border-line bg-card px-4 py-2.5 outline-none focus:border-terra"
        />
        <button disabled={!topic.trim() || busy} className="btn-3d rounded-full bg-terra px-4 font-semibold text-white disabled:opacity-40">
          {busy ? "…" : "Make"}
        </button>
      </form>

      {busy ? (
        <div className="mt-3 flex items-center gap-3" aria-live="polite">
          <Lola mood="thinking" size={36} className="shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-muted">
              <SwapText text={step} className="shimmer-text" />
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-saffron transition-[width] duration-200" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {IDEAS.map((i) => (
            <button key={i} onClick={() => create(i)} className="rounded-full border border-line px-3 py-1 text-xs text-muted">
              {i}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p key={error} className="anim-error-shake mt-2 text-sm text-terra">
          {error}
        </p>
      )}
    </div>
  );
}
