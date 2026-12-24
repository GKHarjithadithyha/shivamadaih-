"use server";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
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
  return changeContent("publications", form, "status");
}
export async function deletePublication(form: FormData) {
  return changeContent("publications", form, "delete");
}
