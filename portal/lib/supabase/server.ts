import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/config/public-env";
import type { Database } from "@/types/database";

/**
 * Per-request server-side Supabase client bound to Next.js request cookies.
 * Respects Supabase Auth user sessions and Row-Level Security (RLS).
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database>> {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Safe to ignore when called from a Server Component where response headers are immutable.
        }
      },
    },
  });
}
