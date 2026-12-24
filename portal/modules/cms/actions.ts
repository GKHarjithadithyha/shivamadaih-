"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireStaff } from "@/lib/auth/staff";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runAction } from "@/lib/utils/action";
import { contentVisibilitySchema, uuidSchema } from "@/lib/validation/common";
import type { ActionResult } from "@/types/action";

import { postInputSchema, type PostInput } from "./schema";
import { SECTIONS, sectionForPost } from "./sections";

const STATUS_MESSAGES = {
  draft: "Moved to drafts. It is no longer on the website.",
  published: "Published.",
  archived: "Archived. It is no longer on the website.",
};

export async function savePost(input: PostInput): Promise<ActionResult> {
  return runAction(async () => {
    const post = postInputSchema.parse(input);
    await requireStaff("cms:edit");
    if (post.publicationStatus === "published" || post.completePublish) {
      await requireStaff("portfolio:publish");
    }
    const supabase = await createSupabaseServerClient();
    const id = unwrap(
      await supabase.rpc("save_post", {
        p_id: post.id,
        p_location_en: post.locationEn,
        p_location_kn: post.locationKn,
        p_event_date: post.eventDate,
        p_start_date: post.startDate,
        p_completion_date: post.completionDate,
        p_budget: post.budget,
        p_source_url: post.sourceUrl,
        p_category: SECTIONS[post.section].category,
        p_project_status: post.projectStatus,
        p_title_en: post.titleEn,
        p_title_kn: post.titleKn,
        p_description_en: post.descriptionEn,
        p_description_kn: post.descriptionKn,
        p_publication_status: post.publicationStatus,
        p_is_featured: post.isFeatured,
        p_media_ids: post.mediaIds,
        p_cover_id: post.coverId,
        p_tag_ids: post.tagIds,
        p_expected_updated_at: post.expectedUpdatedAt,
        p_complete_publish: post.completePublish,
      }),
    );
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    if (post.completePublish !== null) {
      return {
        ok: true,
        message: post.completePublish
          ? "Project completed and published in Completed works."
          : "Project completed. It is saved as a draft in Completed works.",
        redirectTo: `/admin/works/${id}`,
      };
    }
    return { ok: true, message: "Saved.", redirectTo: `/admin/${post.section}/${id}` };
  });
}

export async function setPublicationStatus(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const status = contentVisibilitySchema.parse(form.get("status"));
    await requireStaff("portfolio:publish");
    const supabase = await createSupabaseServerClient();
    unwrap(
      await supabase
        .from("posts")
        .update({ publication_status: status })
        .eq("id", id)
        .is("deleted_at", null)
        .select("id")
        .single(),
    );
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    return { ok: true, message: STATUS_MESSAGES[status] };
  });
}

/** Permanent. Archiving is the reversible choice. The photographs stay in the media library. */
export async function deletePost(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    await requireStaff("portfolio:publish");
    const supabase = await createSupabaseServerClient();
    const post = unwrap(
      await supabase
        .from("posts")
        .delete()
        .eq("id", id)
        .select("category, project_status")
        .single(),
    );
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: "Deleted. Its photographs are still in the media library.",
      redirectTo: `/admin/${sectionForPost(post)}`,
    };
  });
}

export async function createTag(
  nameEn: string,
  nameKn: string,
): Promise<{ tag: { id: string; name_en: string; name_kn: string | null } } | { error: string }> {
  let tag;
  const result = await runAction(async () => {
    await requireStaff("cms:edit");
    const name = z.string().trim().min(1, "Enter a tag name in English.").max(60);
    const name_en = name.parse(nameEn);
    const name_kn = z.string().trim().max(60).parse(nameKn) || null;
    const slug =
      name_en
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || crypto.randomUUID();
    const supabase = await createSupabaseServerClient();
    tag = unwrap(
      await supabase
        .from("tags")
        .insert({ name_en, name_kn, slug })
        .select("id, name_en, name_kn")
        .single(),
    );
    return { ok: true };
  });
  if (result.ok && tag) return { tag };
  return { error: result.ok ? "The tag was not saved." : result.error };
}
