"use server";
import { revalidatePath } from "next/cache";
import { getAppUrl } from "@/config/env";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/db-error";
import { runAction } from "@/lib/utils/action";
import { ValidationError } from "@/lib/utils/errors";
import { activeSchema, inviteSchema, rolesSchema } from "./schema";
function done() {
  revalidatePath("/admin/staff");
  return { ok: true as const, message: "Staff access saved." };
}
function guardSelf(id: string, actor: string) {
  if (id === actor) throw new ValidationError("You cannot change your own access.");
}
export async function inviteStaff(form: FormData) {
  return runAction(async () => {
    const staff = await requireStaff("users:manage");
    const { full_name, email, role } = inviteSchema.parse(Object.fromEntries(form));
    if (email === staff.email.toLowerCase())
      throw new ValidationError("You cannot invite yourself.");
    const db = await createSupabaseServerClient();
    const roleId = unwrap(await db.from("roles").select("id").eq("name", role).single()).id;
    const admin = createSupabaseAdminClient().auth.admin;
    const { data, error } = await admin.inviteUserByEmail(email, {
      data: { full_name },
      redirectTo: new URL(
        "/admin/auth/callback?next=/admin/reset-password",
        getAppUrl(),
      ).toString(),
    });
    if (error || !data.user)
      return {
        ok: false,
        error: "Invitation failed. Check the address and existing staff accounts.",
      };
    const id = data.user.id;
    guardSelf(id, staff.id);
    const profile = await db.from("profiles").insert({ id, email, full_name, is_active: true });
    if (profile.error)
      return {
        ok: false,
        error: "Invitation sent, but the profile could not be created. Check staff accounts.",
      };
    const assignment = await db.from("user_roles").insert({ user_id: id, role_id: roleId });
    if (assignment.error)
      return { ok: false, error: "Invitation sent. Assign the role from the staff list." };
    return done();
  });
}
export async function setStaffRoles(form: FormData) {
  return runAction(async () => {
    const staff = await requireStaff("users:manage");
    const { id, role } = rolesSchema.parse({ id: form.get("id"), role: form.getAll("role") });
    guardSelf(id, staff.id);
    const db = await createSupabaseServerClient();
    const roles = unwrap(await db.from("roles").select("id").in("name", role));
    if (roles.length !== new Set(role).size) throw new ValidationError("Unknown role.");
    unwrap(
      await db.from("user_roles").upsert(
        roles.map((r) => ({ user_id: id, role_id: r.id })),
        { ignoreDuplicates: true },
      ),
    );
    const removed = await db
      .from("user_roles")
      .delete()
      .eq("user_id", id)
      .not("role_id", "in", "(" + roles.map((r) => r.id).join(",") + ")");
    if (removed.error)
      return {
        ok: false,
        error: "New roles saved, but old roles could not be removed. Review this account.",
      };
    return done();
  });
}
export async function setStaffActive(form: FormData) {
  return runAction(async () => {
    const staff = await requireStaff("users:manage");
    const { id, active } = activeSchema.parse(Object.fromEntries(form));
    guardSelf(id, staff.id);
    const db = await createSupabaseServerClient();
    const profile = unwrap(await db.from("profiles").select("is_active").eq("id", id).single());
    const admin = createSupabaseAdminClient().auth.admin;
    // Disable database access first. On activation unblock Auth before granting access.
    if (!active)
      unwrap(
        await db.from("profiles").update({ is_active: false }).eq("id", id).select("id").single(),
      );
    const { error } = await admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
    if (error) {
      if (!active && profile.is_active) {
        revalidatePath("/admin/staff");
        return {
          ok: false,
          error:
            "Staff access disabled. Sign-in ban failed. Turn access on, then off again to retry.",
        };
      }
      return { ok: false, error: "Could not update sign-in access." };
    }
    if (active)
      unwrap(
        await db.from("profiles").update({ is_active: true }).eq("id", id).select("id").single(),
      );
    return done();
  });
}
