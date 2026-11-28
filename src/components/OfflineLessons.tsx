"use client";
import { useEffect } from "react";

/**
 * Asks the service worker to keep the next few lessons on the device (page + its scripts), so they still
 * open with no signal. Answers made offline are queued and sent later (lib/outbox.ts).
 */
export function OfflineLessons({ slugs }: { slugs: string[] }) {
  const key = slugs.join(",");
  useEffect(() => {
    if (!key || !("serviceWorker" in navigator)) return;
    const urls = key.split(",").map((slug) => `/learn/${slug}`);
    navigator.serviceWorker.ready
      .then((registration) => registration.active?.postMessage({ type: "precache-pages", urls }))
      .catch(() => {});
  }, [key]);
  return null;
}
