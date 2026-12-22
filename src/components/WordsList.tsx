"use client";
import { useMemo, useState } from "react";
import { normalize } from "@/lib/score";
import { speak } from "@/lib/speech";
import { MASTERY_MAX, WORD_FILTERS, WORD_SORTS, isDue, mastery, showWords, type MyWord, type WordFilter, type WordSort } from "@/lib/myWords";

/** Rows shown at first and added by "Show more": thousands of rows at once would make a phone stutter. */
const PAGE_SIZE = 60;

/** My words: search in Spanish or English, filter, sort, and tap a word to hear it. */
export function WordsList({ words, now }: { words: MyWord[]; now: number }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WordFilter>("all");
  const [sort, setSort] = useState<WordSort>("mastery");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const found = useMemo(() => showWords(words, { query: normalize(query), filter, sort, now }), [words, query, filter, sort, now]);
  const counts = useMemo(
    () => Object.fromEntries(WORD_FILTERS.map(({ id }) => [id, showWords(words, { query: "", filter: id, sort: "az", now }).length])),
    [words, now],
  );

  return (
    <section className="mt-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE_SIZE);
          }}
          placeholder="Search Spanish or English"
          aria-label="Search your words"
          autoComplete="off"
          className="min-w-0 rounded-2xl border-2 border-line bg-card px-4 py-2.5 outline-none sm:flex-1 focus:border-terra"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as WordSort)}
          aria-label="Sort by"
          className="rounded-2xl border-2 border-line bg-card px-3 py-2.5 font-semibold outline-none focus:border-terra"
        >
          {WORD_SORTS.map((option) => (
            <option key={option.id} value={option.id}>
              Sort: {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {WORD_FILTERS.map((option) => (
          <button
            key={option.id}
            onClick={() => {
              setFilter(option.id);
              setLimit(PAGE_SIZE);
            }}
            aria-pressed={filter === option.id}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              filter === option.id ? "border-terra bg-terra text-white" : "border-line bg-card text-muted"
            }`}
          >
            {option.label} {counts[option.id]}
          </button>
        ))}
      </div>

      {found.length === 0 ? (
        <p className="card mt-3 p-5 text-center text-muted">No words found.</p>
      ) : (
        <ul className="card mt-3 divide-y divide-line overflow-hidden">
          {found.slice(0, limit).map((w) => (
            <li key={w.term}>
              <button onClick={() => speak(w.term)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-line/50">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{w.term} 🔊</span>
                  <span className="block text-xs text-muted">{w.translation}</span>
                </span>
                {isDue(w, now) && <span className="rounded-full bg-terra/10 px-2 py-0.5 text-[0.625rem] font-semibold text-terra">due</span>}
                <span className="flex shrink-0 gap-0.5" aria-label={`Mastery ${mastery(w)} of ${MASTERY_MAX}`}>
                  {Array.from({ length: MASTERY_MAX }, (_, i) => (
                    <span key={i} className={`h-4 w-1.5 rounded-full ${i < mastery(w) ? "bg-olive" : "bg-line"}`} />
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > limit && (
        <button onClick={() => setLimit((n) => n + PAGE_SIZE)} className="btn-3d mt-3 w-full rounded-2xl border border-line bg-card py-3 font-semibold">
          Show more ({found.length - limit} left)
        </button>
      )}
    </section>
  );
}
