import "server-only";

import type { User } from "@supabase/supabase-js";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticationError } from "@/lib/utils/errors";

export async function getAuthenticatedUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
}

/**
 * Whether this session began with an email and password. Invitation and recovery links open a
 * session without one. Supabase signs this into the token and keeps it across refreshes.
 */
export const hasPasswordSession = cache(async (): Promise<boolean> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims.amr ?? []).some(
    (entry) => (typeof entry === "string" ? entry : entry.method) === "password",
  );
});

export async function requireAuthenticatedUser(): Promise<User> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new AuthenticationError("Valid authenticated session is required");
  }
  return user;
}
