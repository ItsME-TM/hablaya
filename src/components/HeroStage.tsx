"use client";
import dynamic from "next/dynamic";
import { preload } from "react-dom";
import type { ReactNode } from "react";
import type { HeroCapabilities, HeroDress } from "@/components/heroDressing";
import type { HeroMood, HeroReaction } from "@/components/Hero3D";
import { SHARED_ANIMATION_FILES, heroModel } from "@/data/heroes";

/** three.js only downloads on pages that show a hero, and only in the browser. */
const Hero3D = dynamic(() => import("@/components/Hero3D"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-3xl" />,
});

/** A 3D hero (or `fallback` when its model file isn't there). Safe to use from server pages. */
export function HeroStage({
  heroId,
  height = 280,
  cheerKey,
  showKey,
  reaction,
  reactionKey,
  mood,
  level,
  interactive,
  dress,
  onCapabilities,
  fallback,
  className,
}: {
  heroId: string;
  dress?: HeroDress;
  height?: number;
  cheerKey?: number;
  /** Change to play the hero's showcase performance (see src/data/heroShowcase.ts). */
  showKey?: number;
  /** React to something (e.g. a right / wrong answer) each time `reactionKey` changes. */
  reaction?: HeroReaction;
  reactionKey?: number;
  mood?: HeroMood;
  /** The learner's level: the pet grows with it. */
  level?: number;
  interactive?: boolean;
  onCapabilities?: (caps: HeroCapabilities) => void;
  fallback?: ReactNode;
  className?: string;
}) {
  // Start downloading the model (and, for heroes, the clip pack it needs first) with the page itself, instead of
  // after three.js has loaded and the view has mounted. A small decorative buddy waits behind the page's own content.
  const model = heroModel(heroId);
  if (model) {
    const options = { as: "fetch", crossOrigin: "anonymous", fetchPriority: interactive === false ? "low" : "auto" } as const;
    preload(model.file, options);
    if (!model.creature && SHARED_ANIMATION_FILES[0]) preload(SHARED_ANIMATION_FILES[0], options);
  }
  return (
    <div style={{ height }} className={`w-full ${className ?? ""}`}>
      <Hero3D
        heroId={heroId}
        height={height}
        cheerKey={cheerKey}
        showKey={showKey}
        reaction={reaction}
        reactionKey={reactionKey}
        mood={mood}
        level={level}
        interactive={interactive}
        dress={dress}
        onCapabilities={onCapabilities}
        fallback={fallback}
      />
    </div>
  );
}
