import { getUser } from "@/lib/supabase/server";
import { ALL_ITEMS, LESSONS, UNITS } from "@/data/lessons";
import { getDrillProfile } from "@/lib/lessonSource";
import { buildPlacementExercises } from "@/lib/exercises";
import type { Sass } from "@/lib/lola";
import { Drill } from "@/components/Drill";

/** Quick test: lessons where both questions are right get marked as done on the path. */
export default async function PlacementPage() {
  const { supabase } = await getUser();
  const profile = await getDrillProfile(supabase);
  const ordered = UNITS.flatMap((u) => u.slugs)
    .map((s) => LESSONS.find((l) => l.slug === s))
    .filter((l): l is (typeof LESSONS)[number] => !!l);

  return (
    <Drill
      exercises={buildPlacementExercises(ordered, ALL_ITEMS)}
      practice="placement"
      title="🎯 Placement test"
      sass={(profile?.sass as Sass) ?? "spicy"}
    />
  );
}
