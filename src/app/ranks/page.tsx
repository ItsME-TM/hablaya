import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { cosmeticById, normalizeLook } from "@/lib/avatar";
import { BOARDS, RANKS_PAGE_SIZE, boardFrom, boardScore, medal, pageFrom, type BoardId, type RankRow } from "@/lib/players";
import { levelInfo } from "@/lib/progress";
import { getClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Rank board: every learner in the app, by total XP, this week's XP or the worth of their collection. */
export default async function RanksPage({ searchParams }: { searchParams: Promise<{ by?: string; page?: string }> }) {
  const params = await searchParams;
  const board = boardFrom(params.by);
  const page = pageFrom(params.page);
  const supabase = await getClient();
  const { data, error } = await supabase.rpc("rank_board", {
    p_by: board,
    p_today: new Date().toISOString().slice(0, 10),
    p_page: page,
    p_size: RANKS_PAGE_SIZE,
  });

  const rows = (data ?? []) as RankRow[];
  const firstPlace = (page - 1) * RANKS_PAGE_SIZE + 1;
  const onPage = rows.filter((row) => row.place >= firstPlace && row.place < firstPlace + RANKS_PAGE_SIZE);
  const me = rows.find((row) => row.is_me);
  const total = rows[0]?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / RANKS_PAGE_SIZE));

  return (
    <div>
      <Link href="/" className="text-muted">
        ← Home
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Rank board</h1>
      <p className="text-sm text-muted">Everyone learning on HablaYa. Tap someone to see their models and collection.</p>

      {error ? (
        <p className="card mt-4 p-4 text-sm text-muted">
          The rank board isn&apos;t set up yet: run <code>supabase/migrations/0015_public_profiles.sql</code> in Supabase.
        </p>
      ) : (
        <>
          <nav aria-label="Rank by" className="mt-4 grid grid-cols-3 gap-2">
            {BOARDS.map((b) => (
              <Link
                key={b.id}
                href={`/ranks?by=${b.id}`}
                aria-current={b.id === board ? "page" : undefined}
                className={`btn-3d rounded-2xl border-2 bg-card px-2 py-2.5 text-center text-sm font-semibold ${b.id === board ? "border-terra text-terra" : "border-line"}`}
              >
                {b.emoji} {b.label}
              </Link>
            ))}
          </nav>
          <p className="mt-2 text-xs text-muted">
            {BOARDS.find((b) => b.id === board)?.blurb} {total.toLocaleString("en")} learner{total === 1 ? "" : "s"}.
          </p>

          {me && !onPage.includes(me) && (
            <div className="card mt-3 overflow-hidden">
              <Row row={me} board={board} />
            </div>
          )}

          {onPage.length === 0 ? (
            <p className="card mt-3 p-5 text-center text-muted">Nobody on this page.</p>
          ) : (
            <ol className="card mt-3 divide-y divide-line overflow-hidden">
              {onPage.map((row, i) => (
                <li key={row.player_id} className="anim-rise" style={{ animationDelay: `${Math.min(i, 12) * 0.04}s` }}>
                  <Row row={row} board={board} />
                </li>
              ))}
            </ol>
          )}

          {lastPage > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              {page > 1 ? <PageLink board={board} page={Math.min(page - 1, lastPage)} label="← Previous" /> : <span />}
              <span className="text-muted">
                Page {page} of {lastPage}
              </span>
              {page < lastPage ? <PageLink board={board} page={page + 1} label="Next →" /> : <span />}
            </div>
          )}

          <Link href="/settings" className="mt-4 inline-block text-xs text-sky">
            Change your name or hide your profile ›
          </Link>
        </>
      )}
    </div>
  );
}

function PageLink({ board, page, label }: { board: BoardId; page: number; label: string }) {
  return (
    <Link href={`/ranks?by=${board}&page=${page}`} className="rounded-full border border-line bg-card px-4 py-2 font-semibold">
      {label}
    </Link>
  );
}

/** One learner: place, avatar, name, level and newest purchase, and the number this board ranks by. */
function Row({ row, board }: { row: RankRow; board: BoardId }) {
  const newest = row.newest_item ? cosmeticById(row.newest_item) : null;
  return (
    <Link href={`/players/${row.player_id}`} className={`more-link flex items-center gap-3 px-3 py-3 ${row.is_me ? "bg-sky/10" : ""}`}>
      <span className={`w-8 shrink-0 text-center font-bold tabular-nums ${row.place <= 3 ? "text-xl" : "text-sm text-muted"}`}>{medal(row.place)}</span>
      <Avatar look={normalizeLook(row.look)} size={42} label={`${row.name}'s avatar`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {row.name}
          {row.is_me && <span className="ml-1 text-xs text-sky">(you)</span>}
        </span>
        <span className="block truncate text-xs text-muted">
          Level {levelInfo(row.xp).level}
          {row.streak > 0 && ` · 🔥 ${row.streak}`}
        </span>
        {newest && <span className="block truncate text-xs text-muted">🛍️ New: {newest.title}</span>}
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{boardScore(row, board)}</span>
      <span className="more-arrow shrink-0 text-muted">›</span>
    </Link>
  );
}
