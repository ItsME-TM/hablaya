import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { loadMyAvatar } from "@/lib/avatarServer";
import { AvatarStudio } from "@/components/AvatarStudio";
import { Avatar } from "@/components/Avatar";

export const dynamic = "force-dynamic";

/** Wardrobe: dress up your avatar and buy costume pieces with gems. */
export default async function AvatarPage() {
  const supabase = await getClient();
  const [mine, wallet, { data: badges }] = await Promise.all([
    loadMyAvatar(supabase),
    supabase.from("wallets").select("gems").maybeSingle(),
    supabase.from("user_badges").select("badge"),
  ]);

  return (
    <div>
      <Link href="/profile" className="text-muted">
        ← Profile
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Wardrobe</h1>
      <p className="text-sm text-muted">Dress up your avatar. Earn gems by learning, then spend them on costumes.</p>

      {!mine.ready || wallet.error ? (
        <div className="card mt-4 flex items-center gap-4 p-4">
          <Avatar size={64} />
          <p className="text-sm text-muted">
            The wardrobe isn&apos;t set up yet: run <code>supabase/migrations/0006_avatars.sql</code> in Supabase (after 0004 and 0005).
          </p>
        </div>
      ) : (
        <AvatarStudio
          gems={wallet.data?.gems ?? 0}
          savedLook={mine.look}
          owned={mine.owned}
          badges={(badges ?? []).map((b) => b.badge as string)}
        />
      )}
    </div>
  );
}
