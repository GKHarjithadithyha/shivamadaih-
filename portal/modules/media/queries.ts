import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { unwrap } from "@/lib/supabase/db-error";

import { APP_CONFIG } from "@/config/app";
import { publicFileUrl } from "@/lib/storage/public-url";
import { toAppError } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function listMedia({
  search,
  page,
  category,
  approval,
}: {
  search: string;
  page: number;
  category?: string | null;
  approval?: string | null;
}) {
  await requireStaff("media:manage");
  const size = APP_CONFIG.pagination.defaultLimit;
  const from = (page - 1) * size;
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("media")
    .select(
      `id, bucket_name, storage_path, original_filename, file_size, width, height,
       alt_text_en, alt_text_kn, location_en, location_kn, created_at, category, approval_status`,
      { count: "exact" },
    )
    .is("deleted_at", null)
    .neq("bucket_name", "original-photos");
  if (category) query = query.eq("category", category);
  if (approval) query = query.eq("approval_status", approval);
  if (search) {
    query = query.or(containsAny(["original_filename", "alt_text_en", "alt_text_kn"], search));
  }
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + size - 1);
  if (error && error.code !== "PGRST103") throw toAppError(error);
  const ids = (data ?? []).map((m) => m.id);
  const usage = new Map(
    ids.length
      ? unwrap(await supabase.rpc("media_usage").in("media_id", ids)).map((row) => [
          row.media_id,
          row,
        ])
      : [],
  );
  return {
    items: (data ?? []).map((media) => ({
      ...media,
      url: publicFileUrl(media),
      postCount: usage.get(media.id)?.post_media ?? 0,
      usage: usage.get(media.id) ?? {
        media_id: media.id,
        post_media: 0,
        album_media: 0,
        news_covers: 0,
        publication_covers: 0,
        hero: 0,
        about: 0,
        site_logos: 0,
        total: 0,
      },
    })),
    total: count ?? 0,
  };
}
