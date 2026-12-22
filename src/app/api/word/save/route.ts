import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { readJson, str } from "@/lib/validate";

/**
 * Adds a tapped word to the learner's Review, due right away. A word they already have keeps its progress.
 * Body: term, translation. Answers { added: false } when it was there already.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const term = str(body?.term, 60);
  const translation = str(body?.translation, 200);
  if (!term || !translation) return NextResponse.json({ error: "term and translation are required" }, { status: 400 });

  const { data, error } = await supabase
    .from("user_words")
    .upsert({ user_id: user.id, term, translation }, { onConflict: "user_id,term", ignoreDuplicates: true })
    .select("term");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ added: (data ?? []).length > 0 });
}
