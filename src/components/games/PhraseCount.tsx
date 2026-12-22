"use client";
import { useEffect, useState } from "react";
import { MIN_POOL, lessonPhraseCount } from "@/lib/games";
import { loadPracticeQuick } from "@/lib/practiceStore";
import { Lola } from "@/components/Lola";

/** Lola's note on the games list: how many of the learner's own phrases the games use. */
export function PhraseCount() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    loadPracticeQuick().then((data) => setCount(lessonPhraseCount(data?.slugs ?? [])));
  }, []);

  return (
    <div className="card mt-4 flex items-center gap-3 p-4">
      <Lola mood="smug" size={52} />
      {count === null ? (
        <div className="skeleton h-10 flex-1" />
      ) : (
        <p className="flex-1 text-sm">
          {count >= MIN_POOL
            ? `${count} phrases from your lessons, and the ones you miss come up more. Let's see if they stuck.`
            : `Playing with the first phrases on your path for now. Finish lessons and your own words join in, with the tricky ones coming up more.`}
        </p>
      )}
    </div>
  );
}
