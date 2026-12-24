import "server-only";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
import { uuidSchema, contentVisibilitySchema } from "@/lib/validation/common";
type Collection = "news" | "albums" | "publications";
export function saved(route: string, redirectTo?: string) {
  revalidatePath("/admin/" + route, "layout");
  revalidatePath("/", "layout");
  return { ok: true as const, message: "Saved.", ...(redirectTo ? { redirectTo } : {}) };
}
export function changeContent(table: Collection, form: FormData, operation: "status" | "delete") {
  return runAction(async () => {
    await requireStaff(table === "publications" ? "publications:manage" : "cms:edit");
    const id = uuidSchema.parse(form.get("id"));
    const change =
      operation === "delete"
        ? { deleted_at: new Date().toISOString() }
        : { publication_status: contentVisibilitySchema.parse(form.get("status")) };
    const db = await createSupabaseServerClient();
    unwrap(
      await db.from(table).update(change).eq("id", id).is("deleted_at", null).select("id").single(),
    );
    return saved(table, operation === "delete" ? "/admin/" + table : undefined);
  });
}
