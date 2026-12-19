"use client";
import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { SwapText } from "@/components/Motion";

/** Shows a friend code; tap shares it (phone share sheet) or copies it. */
export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);

  async function share() {
    const text = `Add me on HablaYa! My friend code: ${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(code);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }
      haptic("select");
    } catch {
      // Share sheet closed: nothing to do.
    }
  }

  return (
    <button onClick={share} className="btn-3d shrink-0 rounded-2xl border-2 border-lavender bg-card px-4 py-2 font-mono text-lg font-bold tracking-widest text-lavender">
      <SwapText text={done ? "Copied ✓" : code} />
    </button>
  );
}
