import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client that uses the service-role key.
 *
 * This bypasses RLS, so it MUST only be used from server-side code (route
 * handlers, server actions) and only after you've verified the caller is
 * actually allowed to do the action — for example, by checking that they
 * are an admin via the normal auth-helpers client first.
 *
 * Required env: SUPABASE_SERVICE_ROLE_KEY (set in .env.local, never exposed
 * to the browser).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Supabase admin client is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment."
    );
  }

  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
