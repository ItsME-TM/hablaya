"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SHOP_ITEMS, MAX_STREAK_FREEZES, boostMinutesLeft, type ShopItem, type ShopItemId } from "@/lib/rewards";
import { MAX_HEARTS } from "@/lib/progress";
import { buyItem } from "@/lib/buy";
import { sfx } from "@/lib/sfx";
import { haptic } from "@/lib/haptics";

type Status = { item: ShopItemId; ok: boolean; message: string } | null;

/** Shop items with live gem balance. Each buy is one locked database call; the page refreshes after. */
export function ShopClient({
  gems: startGems,
  freezes,
  hearts,
  boostUntil,
}: {
  gems: number;
  freezes: number;
  hearts: number;
  boostUntil: string | null;
}) {
  const router = useRouter();
  const [gems, setGems] = useState(startGems);
  const [busy, setBusy] = useState<ShopItemId | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const boostLeft = boostMinutesLeft(boostUntil);

  /** Why an item can't be bought right now, or null when it can. */
  function blockedReason(item: ShopItem): string | null {
    if (item.id === "streak_freeze" && freezes >= MAX_STREAK_FREEZES) return `You hold ${MAX_STREAK_FREEZES}/${MAX_STREAK_FREEZES}`;
    if (item.id === "heart_refill" && hearts >= MAX_HEARTS) return "Hearts are full";
    if (gems < item.price) return `Need ${item.price - gems} more 💎`;
    return null;
  }

  async function buy(item: ShopItem) {
    setBusy(item.id);
    const result = await buyItem(item.id);
    setBusy(null);
    setStatus({ item: item.id, ok: result.ok, message: result.ok ? `${item.emoji} ${item.title}: done!` : result.message });
    if (typeof result.gems === "number") setGems(result.gems);
    if (result.ok) {
      sfx.fanfare();
      haptic("badge");
      router.refresh();
    } else {
      sfx.wrong();
    }
  }

  return (
    <div>
      <section className="card anim-pop mt-4 flex items-center justify-between p-4">
        <div>
          <p className="text-sm text-muted">Your gems</p>
          <p className="text-3xl font-bold text-lavender">💎 {gems}</p>
        </div>
        <p className="max-w-[12rem] text-right text-xs text-muted">Earn gems by finishing lessons, stories, reviews and games, and by climbing leagues.</p>
      </section>

      {boostLeft > 0 && (
        <p className="mt-3 rounded-2xl bg-saffron/25 p-3 text-center text-sm font-semibold">⚡ Double XP is on: {boostLeft} min left</p>
      )}

      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {SHOP_ITEMS.map((item, i) => {
          const blocked = blockedReason(item);
          return (
            <li key={item.id} className="card anim-rise flex items-center gap-4 p-4" style={{ animationDelay: `${i * 0.08}s` }}>
              <span className="text-4xl">{item.emoji}</span>
              <div className="flex-1">
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-muted">{item.desc}</p>
                {item.id === "streak_freeze" && (
                  <p className="mt-1 text-xs text-muted">
                    You have {freezes}/{MAX_STREAK_FREEZES}
                  </p>
                )}
                {status?.item === item.id && (
                  <p className={`mt-1 text-sm font-semibold ${status.ok ? "text-olive" : "text-terra"}`} role="status">
                    {status.message}
                  </p>
                )}
              </div>
              <button
                onClick={() => buy(item)}
                disabled={!!blocked || busy !== null}
                title={blocked ?? undefined}
                className="btn-3d shrink-0 rounded-2xl bg-lavender px-4 py-2.5 font-bold text-white disabled:opacity-40"
              >
                {busy === item.id ? "…" : `💎 ${item.price}`}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
