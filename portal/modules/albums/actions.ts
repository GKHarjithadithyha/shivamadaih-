"use server";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
import { changeContent, saved } from "../cms/content";
import { albumInputSchema, type AlbumInput } from "./schema";
export async function saveAlbum(input: AlbumInput) {
  return runAction(async () => {
    await requireStaff("cms:edit");
    const db = await createSupabaseServerClient();
    const a = albumInputSchema.parse(input);
    const id = unwrap(
      await db.rpc("save_album", {
        p_id: a.id,
        p_title_en: a.titleEn,
        p_title_kn: a.titleKn,
        p_description_en: a.descriptionEn,
        p_description_kn: a.descriptionKn,
        p_media_ids: a.mediaIds,
        p_cover_id: a.coverId,
        p_event_date: a.eventDate,
        p_publication_status: a.publicationStatus,
        p_expected_updated_at: a.expectedUpdatedAt,
        p_category: a.category,
      }),
    );
    return saved("albums", "/admin/albums/" + id);
  });
}
export async function setAlbumStatus(form: FormData) {
  return changeContent("albums", form, "status");
}
export async function deleteAlbum(form: FormData) {
  return changeContent("albums", form, "delete");
}
