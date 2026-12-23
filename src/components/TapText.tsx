"use client";
import { useMemo, useState, type MouseEvent } from "react";
import { Sheet } from "@/components/Sheet";
import { splitWords } from "@/lib/splitWords";
import { speak } from "@/lib/speech";
import type { WordMeaning } from "@/lib/wordLookup";

type Lookup = { state: "loading" } | { state: "failed"; why?: string } | { state: "found"; result: WordMeaning };
type SaveState = "idle" | "saving" | "added" | "already" | "failed";

/** Longest piece of the text sent along when the AI is asked (api/word accepts 400). */
const MAX_CONTEXT = 400;
/** AI answers on this page, so tapping a word again is instant. */
const asked = new Map<string, WordMeaning>();

/** The sentence around a word (its position in the text), for the AI's context. */
function sentenceAround(text: string, at: number): string {
  const start = Math.max(...[". ", "! ", "? "].map((end) => text.lastIndexOf(end, at - 1))) + 1;
  const ends = [". ", "! ", "? "].map((end) => text.indexOf(end, at)).filter((i) => i >= 0);
  const end = ends.length ? Math.min(...ends) + 1 : text.length;
  const sentence = text.slice(start, end).trim();
  return sentence.length <= MAX_CONTEXT ? sentence : text.slice(at, at + MAX_CONTEXT).trim();
}

class LimitError extends Error {}

async function findMeaning(word: string, sentence: string): Promise<WordMeaning | null> {
  const { lookupWord } = await import("@/lib/wordLookup");
  const known = lookupWord(word);
  if (known) return known;
  const key = `${word}\n${sentence}`;
  const before = asked.get(key);
  if (before) return before;
  const res = await fetch("/api/word", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word, sentence }),
  });
  if (res.status === 429) {
    // Daily AI limit reached: show the server's message instead of a bare "couldn't look that up".
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new LimitError(data?.error || "Today's AI requests are used up.");
  }
  if (!res.ok) return null;
  const result = (await res.json()) as WordMeaning;
  asked.set(key, result);
  return result;
}

/**
 * Spanish text where every word can be tapped: hear it, see what it means and save it for Review.
 * One click listener for the whole text (a news page has thousands of words), so the words are plain spans.
 */
export function TapText({ text }: { text: string }) {
  const pieces = useMemo(() => splitWords(text), [text]);
  const [word, setWord] = useState<{ text: string; start: number } | null>(null);
  const [lookup, setLookup] = useState<Lookup>({ state: "loading" });
  const [save, setSave] = useState<SaveState>("idle");

  async function open(tapped: { text: string; start: number }) {
    setWord(tapped);
    setSave("idle");
    setLookup({ state: "loading" });
    let why: string | undefined;
    const result = await findMeaning(tapped.text, sentenceAround(text, tapped.start)).catch((err: unknown) => {
      if (err instanceof LimitError) why = err.message;
      return null;
    });
    setWord((current) => {
      // Another word may have been tapped while this one was being looked up.
      if (current === tapped) setLookup(result ? { state: "found", result } : { state: "failed", why });
      return current;
    });
  }

  function onClick(e: MouseEvent) {
    const start = (e.target as HTMLElement).dataset.word;
    const piece = pieces.find((p) => `${p.start}` === start);
    if (!piece) return;
    speak(piece.text);
    open({ text: piece.text, start: piece.start });
  }

  async function saveWord(result: WordMeaning) {
    setSave("saving");
    try {
      const res = await fetch("/api/word/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.save),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      setSave(((await res.json()) as { added: boolean }).added ? "added" : "already");
    } catch {
      setSave("failed");
    }
  }

  return (
    <>
      <span onClick={onClick}>
        {pieces.map((piece) =>
          piece.word ? (
            <span
              key={piece.start}
              data-word={piece.start}
              className={`cursor-pointer rounded active:bg-saffron/40 ${word?.start === piece.start ? "bg-saffron/40" : ""}`}
            >
              {piece.text}
            </span>
          ) : (
            piece.text
          ),
        )}
      </span>
      <Sheet open={word !== null} onClose={() => setWord(null)} title={word?.text ?? ""}>
        {word && (
          <div className="mt-1">
            <button onClick={() => speak(word.text)} className="text-sm font-semibold text-terra">
              🔊 Hear it
            </button>
            {lookup.state === "loading" && <div className="skeleton mt-4 h-7 w-48" aria-label="Looking it up" />}
            {lookup.state === "failed" && (
              <p className="mt-4 text-sm text-muted">
                {lookup.why ?? (
                  <>
                    Couldn&apos;t look that up.{" "}
                    <button onClick={() => open({ ...word })} className="font-semibold text-terra">
                      Try again
                    </button>
                  </>
                )}
              </p>
            )}
            {lookup.state === "found" && (
              <>
                <p className="mt-3 text-lg">{lookup.result.meaning}</p>
                <button
                  onClick={() => saveWord(lookup.result)}
                  disabled={save === "saving" || save === "added" || save === "already"}
                  className="btn-3d mt-5 w-full rounded-2xl bg-terra py-3 font-semibold text-white disabled:opacity-60"
                >
                  {save === "added"
                    ? "Saved to Review ✓"
                    : save === "already"
                      ? "Already in your Review ✓"
                      : save === "failed"
                        ? "Couldn't save. Try again"
                        : `Save to Review: ${lookup.result.save.term}`}
                </button>
                <p className="mt-2 text-center text-xs text-muted">
                  {lookup.result.save.term} = {lookup.result.save.translation}
                </p>
              </>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
