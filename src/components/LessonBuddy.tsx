"use client";
import { useEffect, useState } from "react";
import { HeroStage } from "@/components/HeroStage";
import type { HeroReaction } from "@/components/Hero3D";
import { heroModel } from "@/data/heroes";
import { loadMyLook } from "@/lib/avatarServer";
import { supabaseClient } from "@/lib/supabase/lazy";

/** Remembers the learner's hero and level on this device, so the buddy shows at once next time. */
const PET_STORAGE_KEY = "hablaya.pet";
const BUDDY_SIZE = 96;

type SavedPet = { hero: string; level?: number };

export function savePet(pet: SavedPet) {
  try {
    localStorage.setItem(PET_STORAGE_KEY, JSON.stringify(pet));
  } catch {}
}

function readPet(): SavedPet | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PET_STORAGE_KEY) ?? "null") as SavedPet | null;
    return saved && typeof saved.hero === "string" ? saved : null;
  } catch {
    return null;
  }
}

/**
 * The learner's 3D pet, small in the corner of a lesson: it hops on a right answer and sighs on a wrong one.
 * Purely decorative (it never takes a tap), and hidden when the learner has no 3D hero.
 */
export function LessonBuddy({ reaction, reactionKey }: { reaction?: HeroReaction; reactionKey: number }) {
  const [pet, setPet] = useState<SavedPet | null>(null);

  useEffect(() => {
    const saved = readPet();
    if (saved) setPet(saved);
    let cancelled = false;
    supabaseClient()
      .then(loadMyLook)
      .then((look) => {
        if (cancelled || !look.hero) return;
        const fresh = { hero: look.hero, level: saved?.level };
        setPet(fresh);
        savePet(fresh);
      })
      .catch(() => {}); // offline: keep the saved one
    return () => {
      cancelled = true;
    };
  }, []);

  if (!pet || !heroModel(pet.hero)) return null;
  return (
    <div className="pointer-events-none fixed right-1 top-14 z-20" style={{ width: BUDDY_SIZE, height: BUDDY_SIZE }} aria-hidden>
      <HeroStage heroId={pet.hero} height={BUDDY_SIZE} level={pet.level} reaction={reaction} reactionKey={reactionKey} interactive={false} />
    </div>
  );
}
