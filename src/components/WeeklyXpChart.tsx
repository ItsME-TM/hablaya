"use client";

type Week = { start: string; xp: number };

const shortDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * XP per week as columns (one series, so no legend: the heading names it). Columns are at most 24 px wide
 * with a 4 px rounded top, square on the shared baseline; a week with no XP draws nothing. Each column's slot
 * is the hover / tap target (bigger than the mark) and shows its value in a tooltip; this week's value is
 * labelled directly. A visually hidden table carries every value for screen readers.
 */
export function WeeklyXpChart({ weeks }: { weeks: Week[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.xp));
  const last = weeks[weeks.length - 1];

  return (
    <figure>
      <div className="relative flex h-40 items-end gap-0.5 border-b border-line pt-7" aria-hidden>
        {/* One recessive gridline at the top value. */}
        <span className="absolute inset-x-0 top-7 border-t border-line" />
        <span className="absolute left-0 top-1.5 text-[10px] text-muted">{max} XP</span>
        {weeks.map((w, i) => {
          const isLast = i === weeks.length - 1;
          const pct = (w.xp / max) * 100;
          return (
            <button
              key={w.start}
              type="button"
              tabIndex={0}
              data-haptic="off"
              className="group relative flex h-full flex-1 items-end justify-center outline-none"
              aria-label={`Week of ${shortDate(w.start)}: ${w.xp} XP`}
            >
              {w.xp > 0 && (
                <span
                  className="block w-full max-w-[24px] rounded-t-[4px] bg-chart transition-opacity group-hover:opacity-80"
                  style={{ height: `${pct}%` }}
                />
              )}
              {isLast && w.xp > 0 && (
                <span className="absolute text-[11px] font-semibold text-ink" style={{ bottom: `calc(${pct}% + 2px)` }}>
                  {w.xp}
                </span>
              )}
              <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg border border-line bg-card px-2 py-1 text-xs text-ink shadow group-hover:block group-focus-visible:block">
                {shortDate(w.start)} · <span className="font-semibold">{w.xp} XP</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted" aria-hidden>
        <span>{shortDate(weeks[0].start)}</span>
        <span>This week</span>
      </div>

      <table className="sr-only">
        <caption>XP per week</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">XP</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.start}>
              <td>{shortDate(w.start)}</td>
              <td>{w.xp}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="sr-only">This week: {last.xp} XP.</figcaption>
    </figure>
  );
}
