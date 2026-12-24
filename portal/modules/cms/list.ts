import "server-only";
import { APP_CONFIG } from "@/config/app";
import { toAppError } from "@/lib/supabase/db-error";
import { publicFileUrl } from "@/lib/storage/public-url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type Filters = { search: string; status: string | null; page: number };
export function pageRange(page: number): [number, number] {
  const size = APP_CONFIG.pagination.defaultLimit;
  return [(page - 1) * size, page * size - 1];
}
export function pageResult<T>({
  data,
  error,
  count,
}: {
  data: T[] | null;
  error: { code: string; message: string } | null;
  count: number | null;
}) {
  if (error && error.code !== "PGRST103") throw toAppError(error);
  return { items: data ?? [], total: count ?? 0 };
}
export async function covers(ids: (string | null)[]) {
  const keys = ids.filter((id) => id !== null);
  if (!keys.length) return new Map<string, string>();
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("media")
    .select("id,bucket_name,storage_path")
    .in("id", keys)
    .is("deleted_at", null);
  if (error) throw toAppError(error);
  return new Map(data.map((m) => [m.id, publicFileUrl(m)]));
}
