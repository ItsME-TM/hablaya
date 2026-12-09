"use client";
import { useEffect, useRef, useState } from "react";
import { ACCENT_KEYS, PERSONS, TENSES, checkForm, explain, tenseById, verbRound, type Tense, type Verdict, type VerbRound } from "@/lib/verbs";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const ROUNDS = 10;
const FULL_POINTS = 20;
/** Right letters, missing accent: counts, but for fewer points and a nudge. */
const ACCENT_POINTS = 10;
const NEXT_AFTER_RIGHT_MS = 900;
/** Verbs kept out of the next rounds so the game doesn't repeat itself. */
const RECENT_VERBS = 6;
const TENSES_KEY = "hablaya-verb-tenses";

function loadTenses(): Tense[] {
  try {
    const saved = JSON.parse(localStorage.getItem(TENSES_KEY) || "[]");
    const valid = Array.isArray(saved) ? saved.filter((t): t is Tense => TENSES.some((x) => x.id === t)) : [];
    return valid.length ? valid : ["present"];
  } catch {
    return ["present"];
  }
}

/**
 * Verb Gym: a pronoun, a verb and a tense; the learner types the conjugated form. Accents matter
 * (a missing one still counts, for half points). A miss shows the right form and the rule behind it.
 */
export function VerbGame({ api }: { api: GameApi }) {
  const [tenses, setTenses] = useState<Tense[]>(loadTenses);
  const recent = useRef<string[]>([]);
  const [round, setRound] = useState<VerbRound>(() => verbRound(tenses));
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, [round]);

  function nextRound(use = tenses) {
    recent.current = [...recent.current, round.verb.inf].slice(-RECENT_VERBS);
    setRound(verbRound(use, recent.current));
    setTyped("");
    setVerdict(null);
  }

  function next() {
    if (index + 1 >= ROUNDS) return api.finish();
    setIndex((n) => n + 1);
    nextRound();
  }

  function check() {
    if (verdict) return next();
    if (!typed.trim()) return;
    const v = checkForm(round.answer, typed);
    setVerdict(v);
    speak(round.answer);
    if (v === "wrong") {
      sfx.wrong();
      api.miss();
      return;
    }
    sfx.correct(api.combo);
    api.hit(v === "right" ? FULL_POINTS : ACCENT_POINTS);
    if (v === "right") setTimeout(next, NEXT_AFTER_RIGHT_MS);
  }

  function giveUp() {
    if (verdict) return;
    setVerdict("wrong");
    setTyped("");
    speak(round.answer);
    api.miss();
  }

  function toggleTense(t: Tense) {
    const on = tenses.includes(t) ? tenses.filter((x) => x !== t) : [...tenses, t];
    if (!on.length) return; // keep at least one
    setTenses(on);
    try {
      localStorage.setItem(TENSES_KEY, JSON.stringify(on));
    } catch {}
    // An unanswered question in a tense that's now off is swapped for one that fits.
    if (!verdict && !on.includes(round.tense)) nextRound(on);
  }

  function addAccent(ch: string) {
    if (verdict) return;
    const el = input.current;
    const start = el?.selectionStart ?? typed.length;
    const end = el?.selectionEnd ?? typed.length;
    setTyped(typed.slice(0, start) + ch + typed.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + 1, start + 1);
    });
  }

  const tense = tenseById(round.tense);
  const person = PERSONS[round.person];
  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Tenses to practise">
        {TENSES.map((t) => {
          const on = tenses.includes(t.id);
          return (
            <button
              key={t.id}
              onClick={() => toggleTense(t.id)}
              aria-pressed={on}
              className={`rounded-full border-2 px-3 py-1 text-sm font-semibold ${on ? "border-lavender bg-lavender/20" : "border-line text-muted"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm font-semibold text-muted">
        Verb {index + 1} of {ROUNDS}
      </p>

      <section key={`${index}-${round.verb.inf}`} className="card anim-card-in mt-2 p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-muted">
          {tense.label} · <span className="normal-case">{tense.en}</span>
        </p>
        <p className="mt-3 text-3xl font-bold md:text-4xl">
          <span className="text-lavender">{person.es}</span> · {round.verb.inf}
        </p>
        <p className="mt-1 text-muted">
          {person.en} · {round.verb.en}
        </p>
        {verdict === "right" && <p className="anim-pop mt-4 text-2xl font-bold text-olive">✓ {round.answer}</p>}
        {verdict === "accent" && (
          <div className="anim-pop mt-4">
            <p className="text-2xl font-bold text-olive">{round.answer}</p>
            <p className="mt-2 inline-block rounded-full bg-saffron/30 px-3 py-0.5 text-sm font-semibold">Almost! Watch the accent (half points).</p>
          </div>
        )}
        {verdict === "wrong" && (
          <div className="anim-pop mt-4">
            <p className="text-2xl font-bold">
              <span className="text-muted line-through decoration-terra">{typed || "…"}</span>{" "}
              <span className="text-olive">{round.answer}</span>
            </p>
            <p className="mt-2 rounded-2xl bg-line/60 px-4 py-2 text-sm">💡 {explain(round.verb, round.tense, round.person)}</p>
          </div>
        )}
      </section>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <input
          ref={input}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={`${person.es.split(" ")[0]} …`}
          aria-label="Your answer"
          lang="es"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          readOnly={!!verdict}
          className={`min-w-0 flex-1 rounded-full border-2 bg-card px-4 py-3 text-lg outline-none ${
            verdict === "wrong" ? "anim-shake border-terra" : verdict ? "border-olive bg-olive/10" : "border-line focus:border-terra"
          }`}
        />
        <button type="submit" className="btn-3d rounded-full bg-terra px-5 font-semibold text-white">
          {verdict && verdict !== "right" ? "Next" : "Check"}
        </button>
      </form>
      <div className="mt-3 flex justify-center gap-1.5">
        {ACCENT_KEYS.map((ch) => (
          <button
            key={ch}
            type="button"
            onMouseDown={(e) => e.preventDefault() /* keep the caret in the box */}
            onClick={() => addAccent(ch)}
            className="h-9 w-9 rounded-lg border border-line bg-card font-semibold"
            aria-label={`Type ${ch}`}
          >
            {ch}
          </button>
        ))}
      </div>
      {!verdict && (
        <button onClick={giveUp} className="mx-auto mt-3 block text-sm font-semibold text-muted">
          Show me the answer
        </button>
      )}
    </div>
  );
}
