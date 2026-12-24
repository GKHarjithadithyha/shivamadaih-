import { expect, it, vi } from "vitest";

import { getTrackedComplaint } from "@/modules/complaints/public-service";

vi.mock("@/config/env", () => ({
  getSupabaseAdminEnv: () => ({ supabaseSecretKey: "test-only" }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc(name: string) {
      if (name === "get_tracking_session") {
        return {
          data: [{ complaint_id: "1", complaint_number: "RSM-2026-000001", phone: "9000000000" }],
        };
      }
      return {
        data: {
          status: "in_progress",
          timeline: [
            {
              status: "in_progress",
              remarks: "Work started",
              remarks_kn: "ಕೆಲಸ ಆರಂಭವಾಗಿದೆ",
              at: "2026-12-24",
            },
          ],
        },
      };
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => ({
            data: { departments: null, complaint_feedback: [], complaint_media: [] },
          }),
        }),
      }),
    }),
  }),
}));

it("returns the Kannada public remark alongside the English tracking remark", async () => {
  const result = await getTrackedComplaint("verified-session");
  expect(result.timeline).toEqual([
    { status: "in_progress", remarks: "Work started", remarksKn: "ಕೆಲಸ ಆರಂಭವಾಗಿದೆ", at: "2026-12-24" },
  ]);
});
