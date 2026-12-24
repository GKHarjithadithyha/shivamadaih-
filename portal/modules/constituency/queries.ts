import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap, toAppError } from "@/lib/supabase/db-error";
export async function getConstituency() {
  await requireStaff("cms:edit");
  const db = await createSupabaseServerClient();
  const [profile, stats] = await Promise.all([
    db.from("constituency_profile").select("*").eq("id", 1).maybeSingle(),
    db.from("constituency_stats").select("*").order("display_order").order("id"),
  ]);
  if (profile.error) throw toAppError(profile.error);
  return { profile: profile.data, stats: unwrap(stats) };
}
