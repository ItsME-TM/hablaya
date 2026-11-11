import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { chat } from "@/lib/openrouter";
import { TUTOR } from "@/data/lessons";
import { currentStreak, safeDay } from "@/lib/awards";
import { quip, type Sass } from "@/lib/lola";

/** Lola's line of the day: one AI call per day, saved on the profile. Falls back to a canned line. */
export async function GET(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const day = safeDay(new URL(req.url).searchParams.get("day"));
  const { data: profile } = await supabase.from("profiles").select("roast, roast_day, sass, xp").eq("id", user.id).maybeSingle();
  if (profile?.roast && profile.roast_day === day) return NextResponse.json({ roast: profile.roast });

  const sass = ((profile?.sass as Sass) ?? "spicy") as Sass;
  const [streak, { count: learned }, { data: weak }] = await Promise.all([
    currentStreak(supabase, day),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    supabase.from("user_words").select("term").gt("times_wrong", 0).order("times_wrong", { ascending: false }).limit(3),
  ]);

  const stats = `Streak: ${streak} days. Words learned: ${learned ?? 0}. Total XP: ${profile?.xp ?? 0}. Weakest words: ${
    (weak ?? []).map((w) => w.term).join(", ") || "none yet"
  }.`;

  let roast: string;
  try {
    const text = await chat([
      {
        role: "system",
        content: `${TUTOR.persona}
${sass === "mild" ? "Today keep the teasing very gentle." : ""}
Write ONE line (max 25 words, English with one simple Spanish word or phrase) greeting the learner for today, based on their stats. Tease, then end with hope. No quotes, no emojis at the start.`,
      },
      { role: "user", content: stats },
    ]);
    roast = text.trim().replace(/^["“]|["”]$/g, "").slice(0, 220);
  } catch {
    // Canned line; `fallback` tells the browser not to keep it as today's line.
    return NextResponse.json({ roast: quip("done", sass), fallback: true });
  }

  await supabase.from("profiles").update({ roast, roast_day: day }).eq("id", user.id);
  return NextResponse.json({ roast });
}
