import { afterEach, describe, expect, it, vi } from "vitest";

import { guestComplaints } from "@/modules/complaints/guest-mode";
import {
  openTrackingLink,
  startTracking,
  trackingToken,
} from "@/modules/complaints/public-service";

const ID = "00000000-0000-4000-8000-000000000001";

vi.mock("@/config/env", () => ({
  getSupabaseAdminEnv: () => ({ supabaseSecretKey: "test-only" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc: () => ({ data: true, error: null }),
    from: () => ({
      select: () => ({
        eq: (_: string, id: string) => ({
          maybeSingle: () => ({
            data: { id, complaint_number: "RSM-2026-000001", phone: "9876500000" },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

afterEach(() => vi.unstubAllEnvs());

describe("guest complaint mode", () => {
  it("turns on only for the exact value false", () => {
    for (const value of ["", "true", "0", "FALSE", "no"]) {
      vi.stubEnv("CITIZEN_OTP_REQUIRED", value);
      expect(guestComplaints()).toBe(false);
    }
    vi.stubEnv("CITIZEN_OTP_REQUIRED", "false");
    expect(guestComplaints()).toBe(true);
  });

  it("opens a complaint only with its own unaltered token", async () => {
    const token = trackingToken(ID);
    await expect(openTrackingLink("1.2.3.4", token)).resolves.toBe(token);
    const other = token.replace(ID, ID.replace(/1$/, "2"));
    for (const bad of [other, `${token}x`, ID, "RSM-2026-000001", ""]) {
      await expect(openTrackingLink("1.2.3.4", bad)).rejects.toThrow("not valid");
    }
  });

  it("sends no SMS, even with Twilio configured", async () => {
    vi.stubEnv("CITIZEN_OTP_REQUIRED", "false");
    vi.stubEnv("TWILIO_ACCOUNT_SID", `AC${"0".repeat(32)}`);
    vi.stubEnv("TWILIO_AUTH_TOKEN", "synthetic");
    vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", `VA${"1".repeat(32)}`);
    const request = vi.spyOn(globalThis, "fetch");
    await expect(startTracking("1.2.3.4", "RSM-2026-000001", "9876500000")).rejects.toThrow(
      "not available",
    );
    expect(request).not.toHaveBeenCalled();
  });
});
