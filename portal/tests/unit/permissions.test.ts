import { describe, expect, it } from "vitest";

import { hasAnyRole, hasPermission, resolvePermissionsForRoles } from "@/lib/auth/permissions";

describe("staff role permissions", () => {
  it("isolates content editors from private complaints and user settings", () => {
    expect(hasPermission(["content_editor"], "portfolio:publish")).toBe(true);
    expect(hasPermission(["content_editor"], "complaints:read_assigned")).toBe(false);
    expect(hasPermission(["content_editor"], "users:manage")).toBe(false);
  });

  it("isolates complaint officers from direct publication and user settings", () => {
    expect(hasPermission(["complaint_officer"], "complaints:manage")).toBe(true);
    expect(hasPermission(["complaint_officer"], "complaints:prepare_public_story")).toBe(true);
    expect(hasPermission(["complaint_officer"], "portfolio:publish")).toBe(false);
    expect(hasPermission(["complaint_officer"], "settings:manage")).toBe(false);
  });

  it("combines permissions cleanly for staff holding multiple roles", () => {
    const combined = resolvePermissionsForRoles(["content_editor", "complaint_officer"]);
    expect(combined.has("portfolio:publish")).toBe(true);
    expect(combined.has("complaints:manage")).toBe(true);
    expect(combined.has("users:manage")).toBe(false);
    expect(hasAnyRole(["content_editor"], ["super_admin", "content_editor"])).toBe(true);
  });
});
