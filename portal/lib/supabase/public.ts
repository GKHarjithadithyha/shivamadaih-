import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/config/public-env";
import type { Database } from "@/types/database";

/**
 * Anonymous client for the public website. It ignores the visitor's cookies on purpose:
 * a signed-in editor must see the published site, not their drafts.
 */
export function createSupabasePublicClient(): SupabaseClient<Database> {
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  return createClient<Database>(supabaseUrl, supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
