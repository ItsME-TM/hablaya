"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { useFocusMode } from "@/lib/focusMode";
import { Lola } from "@/components/Lola";

type Card = { es: string; en: string };

/**
 * Flashcards: Spanish on the front (tap 🔊 to hear it), English on the back. "Got it" puts the card away,
 * "Still learning" sends it to the back of the pile. Practice only: nothing is saved or scored.
 * Keys: Space / Enter flips, 1 = still learning, 2 = got it.
 */
export function Flashcards({ cards }: { cards: Card[] }) {
  const [pile, setPile] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState(0);
  const card = pile[0];
  const finished = !card;

  useFocusMode(!finished);

  function flip() {
    sfx.tap();
    setFlipped((f) => !f);
  }

  function grade(gotIt: boolean) {
    if (!card) return;
    if (gotIt) {
      sfx.correct();
      setKnown((n) => n + 1);
      setPile((p) => p.slice(1));
    } else {
      sfx.tap();
      setAgain((n) => n + 1);
      setPile((p) => [...p.slice(1), p[0]]);
    }
    setFlipped(false);
  }

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement) return; // a focused button handles its own keys
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        flip();
      } else if (flipped && e.key === "1") grade(false);
      else if (flipped && e.key === "2") grade(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // flip / grade only use setters and the current card, which are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, flipped, card]);

  if (finished) {
    return (
      <div className="card anim-pop mt-8 p-6 text-center">
        <Lola mood="proud" size={96} className="mx-auto" />
        <h1 className="mt-3 text-2xl font-bold">All {cards.length} cards done!</h1>
        <p className="mt-2 text-muted">{again === 0 ? "Not one slip. Show-off." : `${again} card${again === 1 ? "" : "s"} needed another look.`}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/words" className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold">
            My words
          </Link>
          <button
            onClick={() => {
              setPile(cards);
              setKnown(0);
              setAgain(0);
            }}
            className="btn-3d rounded-full bg-lavender px-5 py-2.5 font-semibold text-white"
          >
            Go again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header className="flex items-center gap-3">
        <Link href="/words" className="text-2xl leading-none text-muted" aria-label="Close">
          ✕
        </Link>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line">
          <div className="progress-fill h-full rounded-full bg-lavender" style={{ width: `${Math.max(4, (known / cards.length) * 100)}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted">
          {known}/{cards.length}
        </span>
      </header>

      <div key={card.es} className={`flip-card anim-card-in mt-8 ${flipped ? "flipped" : ""}`}>
        <div className="flip-card-inner">
          <button onClick={flip} className="flip-card-face card flex min-h-64 w-full flex-col items-center justify-center p-6 text-center" aria-label="Show the meaning">
            <p className="text-xs uppercase tracking-wide text-muted">Spanish</p>
            <p className="mt-3 text-3xl font-bold leading-tight">{card.es}</p>
            <p className="mt-6 text-sm text-muted">Tap to turn over</p>
          </button>
          <button onClick={flip} className="flip-card-face flip-card-back card flex min-h-64 w-full flex-col items-center justify-center p-6 text-center" aria-label="Show the Spanish">
            <p className="text-xs uppercase tracking-wide text-muted">English</p>
            <p className="mt-3 text-2xl font-bold leading-tight">{card.en}</p>
            <p className="mt-2 text-sm text-muted">{card.es}</p>
          </button>
        </div>
      </div>

      <div className="mt-4 flex justify-center">
        <button onClick={() => speak(card.es)} className="btn-3d rounded-full border border-line bg-card px-4 py-2 text-sm font-medium">
          🔊 Listen
        </button>
      </div>

      {flipped ? (
        <div className="anim-rise mt-6 grid grid-cols-2 gap-3">
          <button onClick={() => grade(false)} className="btn-3d rounded-2xl border-2 border-line bg-card py-3 font-semibold">
            🔁 Still learning
          </button>
          <button onClick={() => grade(true)} className="btn-3d rounded-2xl bg-olive py-3 font-semibold text-white">
            ✓ Got it
          </button>
        </div>
      ) : (
        <p className="mt-6 text-center text-sm text-muted">Say it out loud, then turn it over.</p>
      )}
      <p className="mt-3 hidden text-center text-xs text-muted md:block">Space to turn · 1 still learning · 2 got it</p>
    </div>
  );
}
