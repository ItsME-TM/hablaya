import Link from "next/link";
import { TapText } from "@/components/TapText";
import { getClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Row = {
  batch_id: string;
  edition: "morning" | "night";
  edition_day: string;
  position: number;
  title_es: string;
  summary_es: string;
  source: string | null;
  url: string | null;
  created_at: string;
};

const ZONE = process.env.NEWS_TIME_ZONE || "Asia/Colombo";

function dayLabel(day: string): string {
  try {
    return new Intl.DateTimeFormat("es", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T00:00:00Z`));
  } catch {
    return day;
  }
}

function timeLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es", { timeZone: ZONE, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "";
  }
}

/** Only http(s) links from the feeds are shown as links. */
const safeUrl = (url: string | null) => (url && /^https?:\/\//.test(url) ? url : null);

/**
 * The Spanish news (api/news/run): 3 stories in simple Spanish every morning and night, newest first.
 * The news notification opens this page. Saved news is kept for 30 days.
 */
export default async function NewsPage() {
  const supabase = await getClient();
  const { data, error } = await supabase
    .from("news_items")
    .select("batch_id, edition, edition_day, position, title_es, summary_es, source, url, created_at")
    .order("created_at", { ascending: false })
    .order("position", { ascending: true })
    .limit(90);
  const rows = (data ?? []) as Row[];

  const batches: { id: string; edition: Row["edition"]; day: string; at: string; items: Row[] }[] = [];
  for (const row of rows) {
    let batch = batches.find((b) => b.id === row.batch_id);
    if (!batch) {
      batch = { id: row.batch_id, edition: row.edition, day: row.edition_day, at: row.created_at, items: [] };
      batches.push(batch);
    }
    batch.items.push(row);
  }
  for (const b of batches) b.items.sort((x, y) => x.position - y.position);

  return (
    <div className="pb-10">
      <Link href="/" className="text-sm text-muted">
        ← Home
      </Link>
      <h1 className="mt-3 text-2xl font-bold">📰 Noticias</h1>
      <p className="mt-1 text-muted">Three stories in simple Spanish, every morning and night. Tap any word to see what it means.</p>

      {error && <p className="mt-4 text-sm text-terra">The news isn&apos;t set up yet.</p>}
      {!error && batches.length === 0 && <p className="mt-4 text-sm text-muted">No news yet. The first one comes at 7 AM or 9 PM.</p>}

      {batches.map((b, bi) => (
        <section key={b.id} className="card mt-4 p-4">
          <h2 className="font-semibold capitalize">
            {b.edition === "morning" ? "Mañana" : "Noche"} · {dayLabel(b.day)}
          </h2>
          <p className="text-xs text-muted">{timeLabel(b.at)}</p>
          <ol className="mt-3 space-y-4">
            {b.items.map((item, i) => {
              const link = safeUrl(item.url);
              return (
                // The newest edition's stories rise in one after another; older editions just show.
                <li key={item.position} className={bi === 0 ? "anim-text-reveal" : ""} style={bi === 0 ? { animationDelay: `${0.12 + i * 0.12}s` } : undefined}>
                  <p className="font-semibold">
                    {item.position}. <TapText text={item.title_es} />
                  </p>
                  <p className="mt-1 text-sm">
                    <TapText text={item.summary_es} />
                  </p>
                  {item.source && (
                    <p className="mt-1 text-xs text-muted">
                      {link ? (
                        <a href={link} target="_blank" rel="noreferrer noopener" className="underline">
                          {item.source}
                        </a>
                      ) : (
                        item.source
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
