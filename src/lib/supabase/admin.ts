import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only client with the service role key: bypasses row-level security. Only for jobs that act on many
 * users at once (the hourly reminder sender). Never import it in browser code; the key isn't NEXT_PUBLIC_,
 * so it isn't sent to the browser anyway. Returns null when the key isn't configured.
 */
export function createAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
