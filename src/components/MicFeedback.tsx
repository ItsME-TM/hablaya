"use client";

/**
 * Shows the learner they're being heard while the mic is open:
 * live words (browser recognition) or a moving level meter (recording mode, e.g. iOS home-screen app).
 */
export function MicFeedback({
  listening,
  mode,
  interim,
  level,
  className = "",
}: {
  listening: boolean;
  mode: "native" | "record" | "none";
  interim: string;
  level: number;
  className?: string;
}) {
  if (!listening) return null;

  if (mode === "record") {
    // Five bars, the middle ones react most, like a voice-note meter.
    const weights = [0.5, 0.8, 1, 0.8, 0.5];
    return (
      <div className={`flex h-8 items-center justify-center gap-1 ${className}`} aria-hidden>
        {weights.map((w, i) => (
          <span
            key={i}
            className="w-1.5 rounded-full bg-terra transition-[height] duration-75"
            style={{ height: `${Math.max(6, Math.min(32, 6 + level * w * 30))}px` }}
          />
        ))}
      </div>
    );
  }

  return (
    <p className={`min-h-6 text-center text-lg font-medium ${interim ? "text-ink" : "text-muted"} ${className}`} aria-live="polite">
      {interim ? `“${interim}…”` : "…"}
    </p>
  );
}
