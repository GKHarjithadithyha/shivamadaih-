"use server";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { uuidSchema } from "@/lib/validation/common";
import { runAction } from "@/lib/utils/action";
import { saved } from "../cms/content";
import { profileSchema, statSchema } from "./schema";
export async function saveConstituencyProfile(form: FormData) {
  return runAction(async () => {
    await requireStaff("cms:edit");
    const db = await createSupabaseServerClient();
    unwrap(
      await db
        .from("constituency_profile")
        .upsert({ id: 1, ...profileSchema.parse(Object.fromEntries(form)) })
        .select("id")
        .single(),
    );
    return saved("constituency");
  });
}
export async function saveConstituencyStat(form: FormData) {
  return runAction(async () => {
    await requireStaff("cms:edit");
    const { id, ...fields } = statSchema.parse(Object.fromEntries(form));
    const db = await createSupabaseServerClient();
    const table = db.from("constituency_stats");
    unwrap(
      await (id ? table.update(fields).eq("id", id) : table.insert(fields)).select("id").single(),
    );
    return saved("constituency");
  });
}
export async function deleteConstituencyStat(form: FormData) {
  return runAction(async () => {
    await requireStaff("cms:edit");
    const db = await createSupabaseServerClient();
    unwrap(
      await db
        .from("constituency_stats")
        .delete()
        .eq("id", uuidSchema.parse(form.get("id")))
        .select("id")
        .single(),
    );
    return saved("constituency");
  });
}
