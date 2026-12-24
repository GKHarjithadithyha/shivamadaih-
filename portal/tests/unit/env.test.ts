import { afterEach, describe, expect, it, vi } from "vitest";

import { getAppUrl, getEnvironmentDiagnostics } from "@/config/env";
import {
  checkProjectRefConsistency,
  isPlaceholderValue,
  parsePublicEnv,
  parseServerEnv,
  parseSupabaseAdminEnv,
} from "@/lib/validation/env";

describe("environment validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("parses modern Supabase publishable and secret keys", () => {
    const parsed = parseServerEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
      SUPABASE_SECRET_KEY: "sb_secret_test_key",
      SUPABASE_PROJECT_REF: "abcdefghijklmnopqrst",
      DATABASE_URL:
        "postgresql://postgres:testpass@db.abcdefghijklmnopqrst.supabase.co:5432/postgres",
      APP_URL: "http://localhost:3000",
      NODE_ENV: "development",
    });

    expect(parsed.supabaseUrl).toBe("https://abcdefghijklmnopqrst.supabase.co");
    expect(parsed.supabasePublishableKey).toBe("sb_publishable_test_key");
    expect(parsed.supabaseSecretKey).toBe("sb_secret_test_key");
    expect(parsed.supabaseProjectRef).toBe("abcdefghijklmnopqrst");
    expect(parsed.usedLegacyPublishableKey).toBe(false);
    expect(parsed.usedLegacySecretKey).toBe(false);
  });

  it("supports legacy Supabase anon and service_role keys as fallbacks", () => {
    const publicEnv = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy_anon_key",
    });
    expect(publicEnv.supabasePublishableKey).toBe("legacy_anon_key");
    expect(publicEnv.usedLegacyPublishableKey).toBe(true);

    const adminEnv = parseSupabaseAdminEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "legacy_service_role_key",
    });
    expect(adminEnv.supabaseSecretKey).toBe("legacy_service_role_key");
    expect(adminEnv.usedLegacySecretKey).toBe(true);
  });

  it("rejects empty values, placeholder values, and invalid URLs", () => {
    expect(isPlaceholderValue("your_key_here")).toBe(true);
    expect(isPlaceholderValue("https://example.supabase.co")).toBe(true);

    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "key",
      }),
    ).toThrow();

    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://your-project.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "your_publishable_key",
      }),
    ).toThrow();

    expect(() =>
      parseServerEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub_key",
        SUPABASE_SECRET_KEY: "sec_key",
        DATABASE_URL: "https://not-a-postgres-url.invalid",
        APP_URL: "http://localhost:3000",
      }),
    ).toThrow();
  });

  it("verifies project reference consistency across env inputs", () => {
    const ok = checkProjectRefConsistency(
      {
        NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
        SUPABASE_PROJECT_REF: "abcdefghijklmnopqrst",
        DATABASE_URL: "postgresql://postgres:pw@db.abcdefghijklmnopqrst.supabase.co:5432/postgres",
      },
      "abcdefghijklmnopqrst",
    );
    expect(ok.consistent).toBe(true);
    expect(ok.mismatches).toHaveLength(0);

    const mismatch = checkProjectRefConsistency(
      {
        NEXT_PUBLIC_SUPABASE_URL: "https://zzzzzzzzzzzzzzzzzzzz.supabase.co",
        SUPABASE_PROJECT_REF: "abcdefghijklmnopqrst",
      },
      "abcdefghijklmnopqrst",
    );
    expect(mismatch.consistent).toBe(false);
    expect(mismatch.mismatches.length).toBeGreaterThan(0);
  });

  it("gives the site address without a database connection string", () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("APP_URL", "https://portal.example.org");
    expect(getAppUrl()).toBe("https://portal.example.org");
    for (const bad of ["", "portal.example.org", "javascript:alert(1)"]) {
      vi.stubEnv("APP_URL", bad);
      expect(() => getAppUrl()).toThrow("APP_URL is missing or invalid");
    }
  });

  it("reports environment diagnostics without leaking secret values", () => {
    const secretValue = "super-sensitive-secret-value-123";
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pub_key_123");
    vi.stubEnv("SUPABASE_SECRET_KEY", secretValue);
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("APP_URL", "http://localhost:3000");

    const diagnostics = getEnvironmentDiagnostics();
    const serialized = JSON.stringify(diagnostics);

    expect(diagnostics.hasSupabaseUrl).toBe(true);
    expect(diagnostics.hasPublishableKey).toBe(true);
    expect(diagnostics.hasSecretKey).toBe(true);
    expect(diagnostics.hasDatabaseUrl).toBe(false);
    expect(diagnostics.isConfigured).toBe(false);
    expect(diagnostics.projectRefFromUrl).toBe("abcdefghijklmnopqrst");
    expect(diagnostics.missingFields).toContain("DATABASE_URL");
    expect(serialized).not.toContain(secretValue);
  });
});
