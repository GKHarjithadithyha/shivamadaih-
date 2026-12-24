"use server";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
import { changeContent, saved } from "../cms/content";
import { newsSchema } from "./schema";
export async function saveNews(form: FormData) {
  return runAction(async () => {
    await requireStaff("cms:edit");
    const db = await createSupabaseServerClient();
    const { id, ...fields } = newsSchema.parse(Object.fromEntries(form));
    const table = db.from("news");
    const query = id
      ? table.update(fields).eq("id", id).is("deleted_at", null)
      : table.insert(fields);
    const row = unwrap(await query.select("id").single());
    return saved("news", id ? undefined : "/admin/news/" + row.id);
  });
}
export async function setNewsStatus(form: FormData) {
  return changeContent("news", form, "status");
}
export async function deleteNews(form: FormData) {
  return changeContent("news", form, "delete");
}
