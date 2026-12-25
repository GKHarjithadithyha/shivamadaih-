import { afterEach, describe, expect, it, vi } from "vitest";

async function officeAccessTarget(adminPortalUrl: string) {
  vi.stubEnv("ADMIN_PORTAL_URL", adminPortalUrl);
  vi.resetModules();
  const { default: config } = await import("../../next.config.mjs");
  const redirects = await config.redirects?.();
  return redirects?.find((redirect) => redirect.source === "/office-access")?.destination;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("staff entry address", () => {
  it("stays on this deployment until an admin portal is configured", async () => {
    expect(await officeAccessTarget("")).toBe("/admin/login");
  });

  it("opens the separate admin portal when its address is set", async () => {
    expect(await officeAccessTarget("https://admin.example.org/")).toBe(
      "https://admin.example.org/admin/login",
    );
  });
});
