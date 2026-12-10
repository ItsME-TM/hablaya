"use client";
import type { createClient } from "./client";

type BrowserClient = ReturnType<typeof createClient>;
let client: Promise<BrowserClient> | null = null;

/**
 * The browser Supabase client, downloaded the first time something needs it. Its code (~190 KB, ~68 KB gzipped)
 * then stays out of the first load of pages that only read or write data after they appear (home, shop, friends...),
 * so they show up and respond sooner on phones. Pages that query at once (a lesson) import ./client directly.
 */
export function supabaseClient(): Promise<BrowserClient> {
  client ??= import("./client").then((module) => module.createClient());
  return client;
}
