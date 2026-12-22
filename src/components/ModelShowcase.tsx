"use client";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { HeroStage } from "@/components/HeroStage";
import { HeroThumb } from "@/components/HeroThumb";
import { heroModel } from "@/data/heroes";
import { RARITY_INFO, type AvatarLook, type CosmeticItem } from "@/lib/avatar";

/** Height of the 3D model on a public profile (px). */
const STAGE_HEIGHT = 300;

/** The big 3D model on a public profile, and a shelf of every model the learner has: tap one to put it on the stage. */
export function ModelShowcase({ name, look, models, level }: { name: string; look: AvatarLook; models: CosmeticItem[]; level: number }) {
  const [shownId, setShownId] = useState(look.hero);
  const shown = models.find((model) => model.id === shownId) ?? models[0];
  if (!shown) return null;
  const [light, dark] = heroModel(shown.id)?.colors ?? ["#e3e8f1", "#9aa3b5"];
  const rarity = RARITY_INFO[shown.rarity];

  return (
    <section className="card anim-rise relative mt-4 overflow-hidden">
      <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 50% 35%, ${light}, ${dark} 90%)` }} />
      <div className="relative">
        <HeroStage
          key={shown.id}
          heroId={shown.id}
          height={STAGE_HEIGHT}
          level={level}
          dress={{ gearRight: look.gearRight, gearLeft: look.gearLeft, back: look.back, tint: look.tint, headgear: look.headgear, cape: look.cape }}
          fallback={<Avatar look={{ ...look, hero: shown.id }} size={170} label={shown.title} />}
        />
        <div className="flex items-center justify-between gap-2 px-4 pb-3">
          <div>
            <p className="font-bold">{shown.title}</p>
            <p className="text-xs text-muted">Tap the model to see its move</p>
          </div>
          <div className="flex shrink-0 gap-1.5 text-[10px] font-bold text-white">
            {shown.id === look.hero && <span className="rounded-full bg-terra px-2 py-1">In use</span>}
            <span className="rounded-full px-2 py-1" style={{ background: rarity.color }}>
              {rarity.label}
            </span>
          </div>
        </div>
        {models.length > 1 && (
          <ul aria-label={`${name}'s models`} className="no-scrollbar flex gap-2 overflow-x-auto border-t border-line bg-card px-4 py-3">
            {models.map((model) => (
              <li key={model.id} className="shrink-0">
                <button
                  onClick={() => setShownId(model.id)}
                  aria-pressed={model.id === shown.id}
                  aria-label={model.title}
                  className={`rounded-full border-2 p-0.5 ${model.id === shown.id ? "border-terra" : "border-transparent"}`}
                >
                  <HeroThumb heroId={model.id} size={56} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
