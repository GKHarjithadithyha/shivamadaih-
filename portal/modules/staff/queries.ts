import "server-only";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { unwrap, toAppError } from "@/lib/supabase/db-error";
import { STAFF_ROLES } from "@/constants";
import { pageRange, pageResult } from "../cms/list";
export async function listStaff() {
  await requireStaff("users:manage");
  const db = await createSupabaseServerClient();
  const profiles = unwrap(
    await db
      .from("profiles")
      .select("id,full_name,email,is_active,user_roles(roles(name))")
      .order("full_name"),
  );
  const admin = createSupabaseAdminClient().auth.admin;
  const signIns = new Map<string, string | undefined>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) throw toAppError(error);
    for (const u of data.users) signIns.set(u.id, u.last_sign_in_at);
    if (!data.nextPage) break;
  }
  return profiles.map(({ user_roles, ...p }) => ({
    ...p,
    roles: STAFF_ROLES.filter((r) => user_roles.some((link) => link.roles?.name === r)),
    last_sign_in_at: signIns.get(p.id) ?? null,
  }));
}
export async function listAudit({ page }: { page: number }) {
  await requireStaff("audit:read");
  const db = await createSupabaseServerClient();
  const { items, total } = pageResult(
    await db
      .from("audit_logs")
      .select("id,action,entity_type,entity_id,actor_id,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(...pageRange(page)),
  );
  const ids = items.flatMap((a) => (a.actor_id ? [a.actor_id] : []));
  const names = new Map(
    ids.length
      ? unwrap(await db.from("profiles").select("id,full_name").in("id", ids)).map((p) => [
          p.id,
          p.full_name,
        ])
      : [],
  );
  return {
    items: items.map(({ actor_id, ...a }) => ({
      ...a,
      actor_name: names.get(actor_id ?? "") ?? null,
    })),
    total,
  };
}
