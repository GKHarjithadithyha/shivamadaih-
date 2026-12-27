import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { STAFF_ROLES } from "@/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthenticationError, AuthorizationError } from "@/lib/utils/errors";
import type { StaffRole } from "@/types/domain";

import { hasPermission, type PermissionAction } from "./permissions";
import { getAuthenticatedUser, hasPasswordSession } from "./session";

export interface Staff {
  id: string;
  name: string;
  email: string;
  roles: StaffRole[];
}

/** The signed-in staff member, or null when signed in without an active role. Once per request. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, is_active, user_roles(roles(name))")
    .eq("id", user.id)
    .maybeSingle();
  const names = data?.is_active ? data.user_roles.map((row) => row.roles?.name) : [];
  const roles = STAFF_ROLES.filter((role) => names.includes(role));
  if (!data || roles.length === 0) {
    // Which stage denied access, without personal data.
    console.warn("[Staff lookup]", error?.code ?? (data ? "inactive_or_no_role" : "no_profile"));
    return null;
  }
  return { id: user.id, name: data.full_name, email: user.email ?? "", roles };
});

/** For pages: sends the visitor to sign-in, password setup or the access-denied screen. */
export async function requireStaffPage(permission?: PermissionAction): Promise<Staff> {
  if (!(await getAuthenticatedUser())) redirect("/admin/login");
  if (!(await hasPasswordSession())) redirect("/admin/reset-password");
  const staff = await getStaff();
  if (!staff || (permission && !hasPermission(staff.roles, permission))) {
    redirect("/admin/unauthorised");
  }
  return staff;
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function requireStaff(permission: PermissionAction): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) {
    if (await getAuthenticatedUser()) throw new AuthorizationError("Access denied");
    throw new AuthenticationError("Your session has ended. Sign in again.");
  }
  if (!(await hasPasswordSession())) {
    throw new AuthorizationError("Create your password before you continue.");
  }
  if (!hasPermission(staff.roles, permission)) {
    throw new AuthorizationError("You do not have permission to do this.");
  }
  return staff;
}
