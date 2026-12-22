"use client";
import { useEffect } from "react";
import { GAMES } from "@/lib/games";
import { loadPracticeQuick } from "@/lib/practiceStore";

/** Asks the service worker to keep pages on the device (page + its scripts), so they still open with no signal. */
function keepPages(urls: string[]) {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: "precache-pages", urls })).catch(() => {});
}

/** Keeps the next few lessons. Answers made offline are queued and sent later (lib/outbox.ts). */
export function OfflineLessons({ slugs }: { slugs: string[] }) {
  const key = slugs.join(",");
  useEffect(() => {
    if (key) keepPages(key.split(",").map((slug) => `/learn/${slug}`));
  }, [key]);
  return null;
}

/** Keeps Review and every game, and a copy of the learner's words for them. */
export function OfflinePractice() {
  useEffect(() => {
    keepPages(["/review", "/review/mistakes", "/games", ...GAMES.map((game) => `/games/${game.id}`)]);
    void loadPracticeQuick();
  }, []);
  return null;
}
