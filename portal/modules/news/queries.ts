import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toAppError } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { uuidSchema } from "@/lib/validation/common";
import { publicFileUrl } from "@/lib/storage/public-url";
import { covers, pageRange, pageResult, type Filters } from "../cms/list";
export async function listNews(filters: Filters & { category: string | null }) {
  await requireStaff("cms:edit");
  const db = await createSupabaseServerClient();
  let query = db.from("news").select("*", { count: "exact" }).is("deleted_at", null);
  if (filters.status) query = query.eq("publication_status", filters.status);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.search) query = query.or(containsAny(["title_en", "title_kn"], filters.search));
  const { items, total } = pageResult(
    await query
      .order("news_date", { ascending: false })
      .order("id")
      .range(...pageRange(filters.page)),
  );
  const urls = await covers(items.map((row) => row.cover_image_id));
  return {
    items: items.map((row) => ({ ...row, coverUrl: urls.get(row.cover_image_id ?? "") ?? null })),
    total,
  };
}
export async function getNews(id: string) {
  await requireStaff("cms:edit");
  if (!uuidSchema.safeParse(id).success) return null;
  const db = await createSupabaseServerClient();
  const { data, error } = await db
    .from("news")
    .select("*,media(id,bucket_name,storage_path)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  const { media, ...row } = data;
  return { ...row, cover: media ? { id: media.id, url: publicFileUrl(media) } : null };
}
