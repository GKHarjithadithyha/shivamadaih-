import type { StaffRole } from "@/types/domain";

export type PermissionAction =
  | "dashboard:view"
  | "cms:edit"
  | "portfolio:draft"
  | "portfolio:publish"
  | "media:manage"
  | "publications:manage"
  | "complaints:read_assigned"
  | "complaints:manage"
  | "complaints:prepare_public_story"
  | "departments:manage"
  | "settings:manage"
  | "users:manage"
  | "audit:read";

const ROLE_PERMISSIONS: Record<StaffRole, readonly PermissionAction[]> = {
  super_admin: [
    "dashboard:view",
    "cms:edit",
    "portfolio:draft",
    "portfolio:publish",
    "media:manage",
    "publications:manage",
    "complaints:read_assigned",
    "complaints:manage",
    "complaints:prepare_public_story",
    "departments:manage",
    "settings:manage",
    "users:manage",
    "audit:read",
  ],
  content_editor: [
    "dashboard:view",
    "cms:edit",
    "portfolio:draft",
    "portfolio:publish",
    "media:manage",
    "publications:manage",
  ],
  complaint_officer: [
    "dashboard:view",
    "complaints:read_assigned",
    "complaints:manage",
    "complaints:prepare_public_story",
  ],
};

/**
 * Resolves effective permissions for a staff member who may hold multiple roles.
 */
export function resolvePermissionsForRoles(roles: readonly StaffRole[]): Set<PermissionAction> {
  const permissions = new Set<PermissionAction>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role]) {
      permissions.add(permission);
    }
  }
  return permissions;
}

export function hasAnyRole(
  userRoles: readonly StaffRole[],
  allowedRoles: readonly StaffRole[],
): boolean {
  return allowedRoles.some((role) => userRoles.includes(role));
}

export function hasPermission(
  userRoles: readonly StaffRole[],
  requiredPermission: PermissionAction,
): boolean {
  return resolvePermissionsForRoles(userRoles).has(requiredPermission);
}
