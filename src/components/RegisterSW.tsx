"use client";
import { useEffect } from "react";
import { startOutboxSync } from "@/lib/outbox";

/** App-wide background setup: registers the service worker and sends any answers saved while offline. */
export function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return startOutboxSync();
  }, []);
  return null;
}
