"use server";

import { revalidatePath } from "next/cache";
import { reviewSchema } from "./schema";
import { z } from "zod";

import { requireStaff } from "@/lib/auth/staff";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runAction } from "@/lib/utils/action";
import { uuidSchema } from "@/lib/validation/common";
import type { ActionResult } from "@/types/action";

export async function reviewMedia(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const staff = await requireStaff("media:manage");
    const { id, ...fields } = reviewSchema.parse(Object.fromEntries(form));
    const db = await createSupabaseServerClient();
    unwrap(
      await db
        .from("media")
        .update({ ...fields, reviewed_by: staff.id, reviewed_at: new Date().toISOString() })
        .eq("id", id)
        .is("deleted_at", null)
        .select("id")
        .single(),
    );
    revalidatePath("/admin/media");
    revalidatePath("/", "layout");
    return { ok: true, message: "Review saved." };
  });
}
const altText = z.string().trim().max(300, "Use at most 300 characters.");

export async function updateAltText(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    await requireStaff("media:manage");
    const supabase = await createSupabaseServerClient();
    unwrap(
      await supabase
        .from("media")
        .update({
          alt_text_en: altText.parse(form.get("alt_text_en")) || null,
          alt_text_kn: altText.parse(form.get("alt_text_kn")) || null,
          // Fields left out of the form keep their value.
          ...(form.has("location_en") && {
            location_en: altText.parse(form.get("location_en")) || null,
          }),
          ...(form.has("location_kn") && {
            location_kn: altText.parse(form.get("location_kn")) || null,
          }),
        })
        .eq("id", id)
        .select("id")
        .single(),
    );
    revalidatePath("/admin/media");
    revalidatePath("/", "layout");
    return { ok: true, message: "Photo details saved." };
  });
}

/** The database refuses to delete a record that any page still uses, so no post can break. */
export async function deleteMedia(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    await requireStaff("media:manage");
    const supabase = await createSupabaseServerClient();
    const removeMedia = () =>
      supabase.from("media").delete().eq("id", id).select("bucket_name, storage_path").single();
    let response = await removeMedia();
    if (response.error?.code === "23503") {
      const links = unwrap(
        await supabase
          .from("album_media")
          .select("id, albums!album_media_album_id_fkey!inner(id)")
          .eq("media_id", id)
          .not("albums.deleted_at", "is", null),
      );
      if (links.length) {
        // albums_cover_is_attached_fk also clears the matching album cover.
        unwrap(
          await supabase
            .from("album_media")
            .delete()
            .eq("media_id", id)
            .in(
              "id",
              links.map((link) => link.id),
            ),
        );
      }
      unwrap(
        await supabase
          .from("news")
          .update({ cover_image_id: null })
          .eq("cover_image_id", id)
          .not("deleted_at", "is", null),
      );
      unwrap(
        await supabase
          .from("publications")
          .update({ cover_media_id: null })
          .eq("cover_media_id", id)
          .not("deleted_at", "is", null),
      );
      response = await removeMedia();
    }
    if (response.error?.code === "23503") {
      return {
        ok: false,
        error: "This photograph is still used. Remove it from the post or page first.",
      };
    }
    const media = unwrap(response);
    const { data, error } = await supabase.storage
      .from(media.bucket_name)
      .remove([media.storage_path]);
    revalidatePath("/admin/media");
    if (error || data.length === 0) {
      console.error("[Media] file left in storage", media.bucket_name, media.storage_path);
      return {
        ok: false,
        error: `Removed from the library, but the stored file remains: ${media.bucket_name}/${media.storage_path}. Delete it in Supabase Storage.`,
      };
    }
    return { ok: true, message: "Photograph deleted permanently." };
  });
}
