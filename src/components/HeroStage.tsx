"use client";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { HeroCapabilities, HeroDress } from "@/components/heroDressing";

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
  onCapabilities?: (caps: HeroCapabilities) => void;
  fallback?: ReactNode;
  className?: string;
}) {
  return (
    <div style={{ height }} className={`w-full ${className ?? ""}`}>
      <Hero3D heroId={heroId} height={height} cheerKey={cheerKey} showKey={showKey} dress={dress} onCapabilities={onCapabilities} fallback={fallback} />
    </div>
  );
}
