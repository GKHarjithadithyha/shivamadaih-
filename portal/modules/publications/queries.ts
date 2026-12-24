import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toAppError } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { uuidSchema } from "@/lib/validation/common";
import { publicFileUrl } from "@/lib/storage/public-url";
import { covers, pageRange, pageResult, type Filters } from "../cms/list";
export async function listPublications(filters: Filters) {
  await requireStaff("publications:manage");
  const db = await createSupabaseServerClient();
  let query = db.from("publications").select("*", { count: "exact" }).is("deleted_at", null);
  if (filters.status) query = query.eq("publication_status", filters.status);

  if (filters.search) query = query.or(containsAny(["title_en", "title_kn"], filters.search));
  const { items, total } = pageResult(
    await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(...pageRange(filters.page)),
  );
  const urls = await covers(items.map((row) => row.cover_media_id));
  return {
    items: items.map((row) => ({ ...row, coverUrl: urls.get(row.cover_media_id ?? "") ?? null })),
    total,
  };
}
export async function getPublication(id: string) {
  await requireStaff("publications:manage");
  if (!uuidSchema.safeParse(id).success) return null;
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("publications")
    .select("*,media(id,bucket_name,storage_path)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  const { media, ...row } = data;
  return {
    ...row,
    cover: media ? { id: media.id, url: publicFileUrl(media) } : null,
    pdfUrl: row.pdf_storage_path
      ? publicFileUrl({ bucket_name: "publications", storage_path: row.pdf_storage_path })
      : null,
  };
}
