import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseAdminEnv } from "@/config/env";
import type { Database } from "@/types/database";

/**
 * Privileged server-only administrative Supabase client.
 * Uses the secret / service-role key and bypasses Row-Level Security (RLS).
 *
 * SECURITY: Never import in client code or call before verifying explicit authorization.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> {
  const { supabaseUrl, supabaseSecretKey } = getSupabaseAdminEnv();

  return createClient<Database>(supabaseUrl, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
