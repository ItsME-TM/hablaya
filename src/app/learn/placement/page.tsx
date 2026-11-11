import { getUser } from "@/lib/supabase/server";
import { ALL_ITEMS, LESSONS, UNITS, poolFor } from "@/data/lessons";
import { getDrillProfile } from "@/lib/lessonSource";
import { buildPlacementExercises } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";

/**
 * Placement test: one question per unit, in path order. Units answered correctly are marked as done,
 * up to the first miss (checked again on the server in api/progress).
 */
export default async function PlacementPage() {
  const { supabase } = await getUser();
  const profile = await getDrillProfile(supabase);
  const ordered = UNITS.map((u, i) => ({
    slug: `unit:${i}`,
    items: u.slugs.flatMap((s) => LESSONS.find((l) => l.slug === s)?.items ?? []),
    pool: poolFor(u.slugs[0]),
  }));

  return (
    <Drill
      exercises={buildPlacementExercises(ordered, ALL_ITEMS, 1)}
      practice="placement"
      title="🎯 Placement test"
      sass={(profile?.sass as Sass) ?? "spicy"}
    />
  );
}
