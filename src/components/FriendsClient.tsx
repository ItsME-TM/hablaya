"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/lazy";
import { localDay } from "@/lib/progress";
import { FRIEND_QUEST_GEMS, FRIEND_QUEST_XP } from "@/lib/rewards";
import { callRewardRpc } from "@/lib/rewardRpc";
import { celebrateNow } from "@/lib/celebrate";
import { sfx } from "@/lib/sfx";
import { CopyCode } from "@/components/CopyCode";
import { DuelsCard } from "@/components/DuelsCard";
import { Avatar } from "@/components/Avatar";
import { normalizeLook, type AvatarLook } from "@/lib/avatar";

type Friend = {
  friend_id: string;
  name: string;
  streak: number;
  week_xp: number;
  my_week_xp: number;
  practised_today: boolean;
  friend_streak: number;
  quest_claimed: boolean;
};
const CODE_LENGTH = 8;

/** Your code to share, add a friend by theirs, duel them, and each friend's streak, week and friend quest. */
export function FriendsClient({ code }: { code: string }) {
  const router = useRouter();
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [looks, setLooks] = useState<Map<string, AvatarLook>>(() => new Map());

  /** friend_id -> public profile id (migration 0015); before it the names just aren't links. */
  const [players, setPlayers] = useState<Map<string, string>>(() => new Map());

  const load = useCallback(() => {
    supabaseClient().then((supabase) => {
      supabase
        .rpc("friend_list", { p_today: localDay() })
        .then(({ data }) => setFriends((data ?? []) as Friend[]));
      // Friends' avatars (migration 0006); before it everyone shows the default look.
      supabase
        .rpc("friend_avatars")
        .then(({ data, error }) => {
          if (error) return;
          const rows = (data ?? []) as { friend_id: string; look: unknown }[];
          setLooks(new Map(rows.map((row) => [row.friend_id, normalizeLook(row.look)])));
        });
      supabase.rpc("friend_players").then(({ data, error }) => {
        if (error) return;
        setPlayers(new Map(((data ?? []) as { friend_id: string; player_id: string }[]).map((row) => [row.friend_id, row.player_id])));
      });
    });
  }, []);
  useEffect(load, [load]);

  async function addFriend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await callRewardRpc<{ ok: boolean; message: string; gems: null; name: string | null }>("add_friend", { p_code: input });
    setBusy(false);
    setMessage({ ok: result.ok, text: result.ok ? `${result.name ?? "Your friend"} added! 🎉` : result.message });
    if (result.ok) {
      sfx.correct();
      setInput("");
      load();
    } else {
      sfx.wrong();
    }
  }

  async function remove(friend: Friend) {
    if (!window.confirm(`Remove ${friend.name} from your friends?`)) return;
    await (await supabaseClient()).rpc("remove_friend", { p_friend: friend.friend_id });
    load();
  }

  async function duel(friend: Friend) {
    setMessage(null);
    const result = await callRewardRpc<{ ok: boolean; message: string; gems: null; duel_id: string | null }>("create_duel", { p_friend: friend.friend_id });
    if (result.ok && result.duel_id) router.push(`/duel/${result.duel_id}`);
    else setMessage({ ok: false, text: result.message });
  }

  async function claim(friend: Friend) {
    const result = await callRewardRpc("claim_friend_quest", { p_friend: friend.friend_id, p_today: localDay() });
    if (!result.ok) {
      setMessage({ ok: false, text: result.message });
      return;
    }
    celebrateNow([{ kind: "reward", emoji: "🤝", title: "Friend quest done!", detail: `You and ${friend.name}: ${FRIEND_QUEST_XP} XP together.`, gems: FRIEND_QUEST_GEMS }]);
    load();
    router.refresh();
  }

  return (
    <div>
      <section className="card mt-4 flex items-center justify-between gap-3 p-4">
        <div>
          <p className="font-semibold">Your friend code</p>
          <p className="text-sm text-muted">Tap to share it.</p>
        </div>
        <CopyCode code={code} />
      </section>

      <form onSubmit={addFriend} className="mt-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          maxLength={CODE_LENGTH}
          placeholder="Friend's code"
          autoCapitalize="characters"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-card px-4 py-2.5 font-mono tracking-widest outline-none focus:border-terra"
        />
        <button disabled={busy || input.trim().length !== CODE_LENGTH} className="btn-3d rounded-2xl bg-terra px-5 font-semibold text-white disabled:opacity-40">
          {busy ? "…" : "Add"}
        </button>
      </form>
      {message && <p className={`mt-2 text-sm ${message.ok ? "text-olive" : "text-terra"}`}>{message.text}</p>}

      <DuelsCard />

      {friends === null ? (
        <div className="mt-5 grid gap-3">
          <div className="skeleton h-24" />
          <div className="skeleton h-24" />
        </div>
      ) : friends.length === 0 ? (
        <p className="card mt-5 p-5 text-center text-muted">No friends yet. Share your code and add theirs!</p>
      ) : (
        <ul className="mt-5 grid gap-3">
          {friends.map((f, i) => {
            const together = f.week_xp + f.my_week_xp;
            const questDone = together >= FRIEND_QUEST_XP;
            return (
              <li key={f.friend_id} className="card anim-rise p-4" style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="flex items-center gap-3">
                  <Avatar look={looks.get(f.friend_id)} size={44} label={`${f.name}'s avatar`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {f.name} {f.practised_today && <span title="Practised today">✅</span>}
                    </p>
                    <p className="text-xs text-muted">
                      🔥 {f.streak} day streak · ⚡ {f.week_xp} XP this week
                    </p>
                  </div>
                  {f.friend_streak > 1 && (
                    <span className="shrink-0 rounded-full bg-saffron/25 px-2 py-1 text-xs font-bold" title="Days in a row you both practised">
                      🤝 {f.friend_streak}
                    </span>
                  )}
                </div>

                <div className="mt-3 rounded-2xl bg-line/50 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">Friend quest: {FRIEND_QUEST_XP} XP together</span>
                    <span className="tabular-nums text-muted">
                      {Math.min(together, FRIEND_QUEST_XP)} / {FRIEND_QUEST_XP}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
                    {/* Two parts of one bar, your XP and theirs, with a thin gap between them. */}
                    <div className="flex h-full gap-0.5">
                      <span className="block h-full bg-terra" style={{ width: `${Math.min(100, (f.my_week_xp / FRIEND_QUEST_XP) * 100)}%` }} />
                      <span
                        className="block h-full bg-sky"
                        style={{ width: `${Math.max(0, Math.min(100 - (f.my_week_xp / FRIEND_QUEST_XP) * 100, (f.week_xp / FRIEND_QUEST_XP) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted">
                    <span>
                      <span className="text-terra">■</span> you {f.my_week_xp} · <span className="text-sky">■</span> {f.name} {f.week_xp}
                    </span>
                    {f.quest_claimed ? (
                      <span className="font-semibold text-olive">Claimed ✓</span>
                    ) : questDone ? (
                      <button onClick={() => claim(f)} className="btn-3d rounded-full bg-lavender px-3 py-1 font-bold text-white">
                        Claim 💎 {FRIEND_QUEST_GEMS}
                      </button>
                    ) : (
                      <span>💎 {FRIEND_QUEST_GEMS}</span>
                    )}
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <button onClick={() => remove(f)} className="text-xs text-muted underline">
                    Remove
                  </button>
                  <button onClick={() => duel(f)} className="btn-3d rounded-full border border-line bg-card px-4 py-1.5 text-sm font-semibold">
                    ⚔️ Duel
                  </button>
                  {players.has(f.friend_id) && (
                    <Link href={`/players/${players.get(f.friend_id)}`} className="text-sm font-semibold text-terra">
                      See profile ›
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
