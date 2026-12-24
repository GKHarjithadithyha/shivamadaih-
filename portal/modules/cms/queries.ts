import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { covers, pageRange, pageResult } from "./list";
export async function listProjectArchive(filters: {
  search: string;
  stage: string | null;
  page: number;
}) {
  await requireStaff("cms:edit");
  const db = await createSupabaseServerClient();
  let query = db
    .from("posts")
    .select("*", { count: "exact" })
    .is("deleted_at", null)
    .eq("category", "development_work");
  if (filters.stage) query = query.eq("project_status", filters.stage);

  if (filters.search)
    query = query.or(
      containsAny(["title_en", "title_kn", "location_en", "location_kn"], filters.search),
    );
  const { items, total } = pageResult(
    await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(...pageRange(filters.page)),
  );
  const urls = await covers(items.map((row) => row.cover_image_id));
  return {
    items: items.map((row) => ({ ...row, coverUrl: urls.get(row.cover_image_id ?? "") ?? null })),
    total,
  };
}

import { APP_CONFIG } from "@/config/app";
import { publicFileUrl } from "@/lib/storage/public-url";
import { toAppError, unwrap } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import type { PublicationStatus } from "@/types/domain";

import { SECTIONS, type SectionKey } from "./sections";

export async function listPosts(options: {
  section: SectionKey;
  search: string;
  status: PublicationStatus | null;
  page: number;
}) {
  const { category, projectStatuses } = SECTIONS[options.section];
  const size = APP_CONFIG.pagination.defaultLimit;
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("posts")
    .select(
      `id, title_en, title_kn, publication_status, project_status, is_featured, updated_at,
       cover_image_id,
       post_media!post_media_post_id_fkey(media_id, display_order, media(bucket_name, storage_path))`,
      { count: "exact" },
    )
    .eq("category", category)
    .is("deleted_at", null);
  if (projectStatuses.length > 0) query = query.in("project_status", projectStatuses);
  if (options.status) query = query.eq("publication_status", options.status);
  if (options.search) query = query.or(containsAny(["title_en", "title_kn"], options.search));

  const from = (options.page - 1) * size;
  const { data, count, error } = await query
    .order("updated_at", { ascending: false })
    .order("id")
    .range(from, from + size - 1);
  // PGRST103: the page is past the end, for example after deleting the last row.
  if (error && error.code !== "PGRST103") throw toAppError(error);

  const posts = (data ?? []).map(({ post_media, ...post }) => {
    const photos = post_media.toSorted((a, b) => a.display_order - b.display_order);
    const cover = photos.find((photo) => photo.media_id === post.cover_image_id) ?? photos[0];
    return {
      ...post,
      photoCount: photos.length,
      coverUrl: cover?.media ? publicFileUrl(cover.media) : null,
    };
  });
  return { posts, total: count ?? 0 };
}

export async function getPost(id: string) {
  if (!uuidSchema.safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("posts")
    .select(
      `*, post_tags(tag_id),
       post_media!post_media_post_id_fkey(display_order,
         media(id, bucket_name, storage_path, original_filename))`,
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  const { post_media, post_tags, ...post } = data;
  return {
    ...post,
    tagIds: post_tags.map((row) => row.tag_id),
    photos: post_media
      .toSorted((a, b) => a.display_order - b.display_order)
      .flatMap(({ media }) =>
        media ? [{ id: media.id, name: media.original_filename, url: publicFileUrl(media) }] : [],
      ),
  };
}

export type PostDetail = NonNullable<Awaited<ReturnType<typeof getPost>>>;

export async function listTags() {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.from("tags").select("id, name_en, name_kn").order("name_en"));
}
