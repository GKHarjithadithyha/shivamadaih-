"use server";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
import { ValidationError } from "@/lib/utils/errors";
import { uuidSchema } from "@/lib/validation/common";
import { changeContent, saved } from "../cms/content";
import { publicationSchema } from "./schema";
export async function savePublication(form: FormData) {
  return runAction(async () => {
    await requireStaff("publications:manage");
    const db = await createSupabaseServerClient();
    const { id, ...fields } = publicationSchema.parse(Object.fromEntries(form));
    const table = db.from("publications");
    const query = id
      ? table.update(fields).eq("id", id).is("deleted_at", null)
      : table.insert(fields);
    const row = unwrap(await query.select("id").single());
    return saved("publications", id ? undefined : "/admin/publications/" + row.id);
  });
}
export async function setPublicationStatus(form: FormData) {
  if (form.get("status") === "published") {
    // A book is only worth publishing with its PDF; checked here so every Publish button obeys it.
    const blocked = await runAction(async () => {
      await requireStaff("publications:manage");
      const db = await createSupabaseServerClient();
      const row = unwrap(
        await db
          .from("publications")
          .select("pdf_storage_path")
          .eq("id", uuidSchema.parse(form.get("id")))
          .is("deleted_at", null)
          .single(),
      );
      if (!row.pdf_storage_path) throw new ValidationError("Upload the PDF before publishing.");
      return { ok: true };
    });
    if (!blocked.ok) return blocked;
  }
  return changeContent("publications", form, "status");
}
export async function deletePublication(form: FormData) {
  return changeContent("publications", form, "delete");
}
