import type { SupabaseClient } from "@supabase/supabase-js";

/** Supabase answers with at most this many rows per request. */
const PAGE = 1000;
/** Far more words than the path teaches; stops a runaway loop. */
const MAX_ROWS = 10_000;

/** Every word the signed-in learner has met (row-level security keeps it to their own), page by page. */
export async function allUserWords<T>(supabase: SupabaseClient, columns: string): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < MAX_ROWS) {
    const { data, error } = await supabase
      .from("user_words")
      .select(columns)
      .order("term")
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as T[]));
    if ((data ?? []).length < PAGE) break;
  }
  return rows;
}
