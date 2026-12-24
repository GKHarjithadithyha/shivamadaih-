import { afterEach, describe, expect, it, vi } from "vitest";

const cookieStoreMock = {
  getAll: vi.fn(() => []),
  set: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStoreMock),
}));

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ConfigurationError } from "@/lib/utils/errors";

describe("Supabase client factories", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates a browser client with only public Supabase env vars", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");

    const client = createSupabaseBrowserClient();
    expect(client).toBeDefined();
    expect(typeof client.auth.getUser).toBe("function");
  });

  it("creates a cookie-bound server client without requiring secret keys", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const client = await createSupabaseServerClient();
    expect(client).toBeDefined();
    expect(typeof client.auth.getUser).toBe("function");
  });

  it("creates an admin client using secret key and fails closed when missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefghijklmnopqrst.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    expect(() => createSupabaseAdminClient()).toThrow(ConfigurationError);

    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test_key");
    const adminClient = createSupabaseAdminClient();
    expect(adminClient).toBeDefined();
    expect(typeof adminClient.auth.admin.listUsers).toBe("function");
  });
});
