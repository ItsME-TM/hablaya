import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES } from "@/data/guides";
import { LESSONS, SECTIONS, UNITS } from "@/data/lessons";
import { SpeakButton } from "@/components/SpeakButton";
import { MemoryHooks } from "@/components/MemoryHooks";
import { UnitChecklist } from "@/components/UnitChecklist";

/** Unit guidebook: tips plus the unit's key phrases (the first two of each lesson). Static: no user data. */
export function generateStaticParams() {
  return UNITS.map((_, i) => ({ unit: String(i + 1) }));
}

export default async function GuidePage({ params }: { params: Promise<{ unit: string }> }) {
  const { unit } = await params;
  const n = Number(unit);
  const u = UNITS[n - 1];
  const guide = GUIDES[n - 1];
  if (!u || !guide) notFound();
  const section = SECTIONS.find((s) => s.id === u.section)!;
  const lessons = u.slugs.map((s) => LESSONS.find((l) => l.slug === s)!).filter(Boolean);

  return (
    <div>
      <Link href="/learn" className="text-sm text-muted">
        ← Learn
      </Link>
      <header className="mt-3 rounded-2xl px-5 py-4 text-white" style={{ background: u.color }}>
        <p className="text-sm opacity-90">
          📘 Guidebook · Section {section.id} · {section.cefr}
        </p>
        <h1 className="text-2xl font-bold">{u.title}</h1>
      </header>

      <p className="mt-4 text-sm text-muted">
        New here? Start with the{" "}
        <Link href="/learn/map" className="font-bold text-terra">
          🗺️ map of Spanish
        </Link>{" "}
        to see where this unit fits. Read each tip and ask yourself <b>why</b> it works.
      </p>

      <section className="mt-3 grid gap-3 md:grid-cols-3">
        {guide.tips.map((t) => (
          <article key={t.title} className="card p-4">
            <h2 className="font-bold">💡 {t.title}</h2>
            <p className="mt-1 text-sm leading-relaxed">{t.body}</p>
          </article>
        ))}
      </section>

      <h2 className="mt-6 font-semibold">Key phrases</h2>
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        {lessons.map((l) => (
          <section key={l.slug} className="card p-4">
            <p className="text-sm font-bold text-muted">
              {l.emoji} {l.title}
            </p>
            <ul className="mt-2 divide-y divide-line">
              {l.items.slice(0, 3).map((i) => (
                <li key={i.es} className="py-2">
                  <SpeakButton es={i.es} en={i.en} />
                  <MemoryHooks item={i} className="mt-1 pl-9" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <UnitChecklist unit={n} />

      <div className="mt-6 flex justify-between text-sm font-semibold">
        {n > 1 ? <Link href={`/learn/guide/${n - 1}`}>‹ Unit {n - 1}</Link> : <span />}
        {n < UNITS.length ? <Link href={`/learn/guide/${n + 1}`}>Unit {n + 1} ›</Link> : <span />}
      </div>
    </div>
  );
}
