import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toAppError } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { uuidSchema } from "@/lib/validation/common";
import { publicFileUrl } from "@/lib/storage/public-url";
import { covers, pageRange, pageResult, type Filters } from "../cms/list";
export async function listAlbums(filters: Filters) {
  await requireStaff("cms:edit");
  const db = await createSupabaseServerClient();
  let query = db
    .from("albums")
    .select("*,album_media!album_media_album_id_fkey(count)", { count: "exact" })
    .is("deleted_at", null);
  if (filters.status) query = query.eq("publication_status", filters.status);

  if (filters.search) query = query.or(containsAny(["title_en", "title_kn"], filters.search));
  const { items, total } = pageResult(
    await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(...pageRange(filters.page)),
  );
  const urls = await covers(items.map((row) => row.cover_image_id));
  return {
    items: items.map(({ album_media, ...row }) => ({
      ...row,
      photoCount: album_media[0]?.count ?? 0,
      coverUrl: urls.get(row.cover_image_id ?? "") ?? null,
    })),
    total,
  };
}
export async function getAlbum(id: string) {
  await requireStaff("cms:edit");
  if (!uuidSchema.safeParse(id).success) return null;
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("albums")
    .select(
      "*,album_media!album_media_album_id_fkey(display_order,media(id,original_filename,bucket_name,storage_path))",
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  const { album_media, ...row } = data;
  return {
    ...row,
    photos: album_media
      .toSorted((a, b) => a.display_order - b.display_order)
      .flatMap(({ media }) =>
        media ? [{ id: media.id, name: media.original_filename, url: publicFileUrl(media) }] : [],
      ),
  };
}
