import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { UNITS } from "@/data/lessons";
import { buildJumpExercises, jumpPlan, JUMP_LIVES } from "@/lib/jump";
import { getDrillProfile } from "@/lib/lessonSource";
import type { Sass } from "@/lib/lola";
import { JumpTest } from "@/components/JumpTest";
import { Lola } from "@/components/Lola";

export const dynamic = "force-dynamic";

/** "Jump here" test: /learn/jump/7 jumps to Unit 7 (the number shown on the path). */
export default async function JumpPage({ params }: { params: Promise<{ unit: string }> }) {
  const { unit } = await params;
  const to = Number(unit) - 1;
  const supabase = await getClient();
  const [{ data: progress }, profile] = await Promise.all([
    supabase.from("lesson_progress").select("lesson_slug").gt("crowns", 0),
    getDrillProfile(supabase),
  ]);
  const plan = jumpPlan((progress ?? []).map((p) => p.lesson_slug as string), to);

  if (!plan) {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <Lola mood="thinking" size={88} className="mx-auto" />
        <h1 className="mt-3 text-xl font-bold">Can&apos;t jump there</h1>
        <p className="mt-1 text-muted">You can jump ahead to a later unit in the section you&apos;re in now.</p>
        <Link href="/learn" className="btn-3d mt-5 inline-block rounded-full bg-terra px-5 py-2.5 font-semibold text-white">
          Back to the path
        </Link>
      </div>
    );
  }

  return (
    <JumpTest
      exercises={buildJumpExercises(plan)}
      unit={to}
      unitTitle={UNITS[to].title}
      skippedUnits={plan.units.length}
      skippedLessons={plan.slugs.length}
      lives={JUMP_LIVES}
      sass={(profile?.sass as Sass) ?? "spicy"}
    />
  );
}
