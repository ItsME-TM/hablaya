import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { FriendsClient } from "@/components/FriendsClient";

export const dynamic = "force-dynamic";

/** Friends: your code, add by code, friends' streaks and weekly XP, friend quests. */
export default async function FriendsPage() {
  const supabase = await getClient();
  const { data: code, error } = await supabase.rpc("my_friend_code");

  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Friends</h1>
      <p className="text-sm text-muted">Practise together: streaks side by side, a weekly friend quest and 60-second duels.</p>

      {error || typeof code !== "string" ? (
        <p className="card mt-4 p-4 text-sm text-muted">
          Friends aren&apos;t set up yet: run <code>supabase/migrations/0005_engagement.sql</code> in Supabase.
        </p>
      ) : (
        <FriendsClient code={code} />
      )}
    </div>
  );
}
