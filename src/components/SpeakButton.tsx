"use client";
import { speak } from "@/lib/speech";

/** A row you can tap to hear a Spanish phrase (with its English underneath). */
export function SpeakButton({ es, en, className = "" }: { es: string; en?: string; className?: string }) {
  return (
    <button onClick={() => speak(es)} className={`flex w-full items-center gap-3 text-left ${className}`}>
      <span className="text-lg" aria-hidden>
        🔊
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{es}</span>
        {en && <span className="block text-sm text-muted">{en}</span>}
      </span>
    </button>
  );
}
