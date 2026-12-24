import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/config/public-env";
import type { Database } from "@/types/database";

/**
 * Browser-safe Supabase client using only the public URL and publishable/anon key.
 * Row-Level Security (RLS) policies remain strictly enforced.
 */
export function createSupabaseBrowserClient(): SupabaseClient<Database> {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
