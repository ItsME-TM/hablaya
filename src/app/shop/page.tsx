import Link from "next/link";
import { getClient } from "@/lib/supabase/server";
import { currentHearts } from "@/lib/progress";
import { ShopClient } from "@/components/ShopClient";
import { Avatar } from "@/components/Avatar";
import { loadMyLook } from "@/lib/avatarServer";

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const supabase = await getClient();
  const [wallet, { data: profile }, myLook] = await Promise.all([
    supabase.from("wallets").select("gems, xp_boost_until").maybeSingle(),
    supabase.from("profiles").select("streak_freezes, hearts, hearts_at").maybeSingle(),
    loadMyLook(supabase),
  ]);
  const hearts = profile ? currentHearts(profile.hearts, profile.hearts_at).hearts : 0;

  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Shop</h1>
      <p className="text-sm text-muted">Spend your gems on a little help, or on looking good.</p>

      <Link href="/avatar" className="card btn-3d anim-pop mt-4 flex items-center gap-4 overflow-hidden p-4">
        <Avatar look={myLook} size={64} label="Your avatar" />
        <span className="flex-1">
          <span className="block text-lg font-bold">👗 Wardrobe</span>
          <span className="block text-sm text-muted">3D heroes, creatures, wings, gear, colours & effects. Legendary pieces included!</span>
        </span>
        <span className="text-2xl text-muted">›</span>
      </Link>

      {wallet.error ? (
        <p className="card mt-4 p-4 text-sm text-muted">
          The shop isn&apos;t set up yet: run <code>supabase/migrations/0004_gems_leagues.sql</code> in Supabase.
        </p>
      ) : (
        <ShopClient
          gems={wallet.data?.gems ?? 0}
          freezes={profile?.streak_freezes ?? 0}
          hearts={hearts}
          boostUntil={wallet.data?.xp_boost_until ?? null}
        />
      )}
    </div>
  );
}
