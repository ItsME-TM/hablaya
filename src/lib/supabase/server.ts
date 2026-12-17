import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { userFromClaims } from "./claims";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(toSet: CookieToSet[]) {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component; middleware refreshes the session instead.
          }
        },
      },
    },
  );
}

/**
 * Returns the signed-in user and a client, or a null user when signed out.
 * getClaims() checks the session token on the server itself when the Supabase project signs tokens with
 * its newer asymmetric keys, so no request to Supabase Auth is needed; with the older shared-secret keys it
 * asks Supabase Auth, exactly like getUser() did. Either way a forged or expired token is refused.
 */
export async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, user: userFromClaims(data?.claims) };
}

/**
 * A database client for a page that doesn't need the user's details. The middleware has already checked
 * the session on this request, and row-level security still limits every query to the signed-in user,
 * so this skips a second sign-in check.
 */
export async function getClient() {
  return createClient();
}
