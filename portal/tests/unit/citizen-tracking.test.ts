import { expect, it, vi } from "vitest";

import { getTrackedComplaint } from "@/modules/complaints/public-service";

const signed = vi.fn().mockResolvedValue({ data: [{ signedUrl: "signed" }] });
const view = { status: "in_progress" };
vi.mock("@/config/env", () => ({
  getSupabaseAdminEnv: () => ({ supabaseSecretKey: "test-only" }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    storage: { from: () => ({ createSignedUrls: signed }) },
    rpc(name: string) {
      if (name === "get_tracking_session") {
        return {
          data: [{ complaint_id: "1", complaint_number: "RSM-2026-000001", phone: "9000000000" }],
        };
      }
      return {
        data: {
          status: view.status,
          resolution_notes: "draft",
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
            data: {
              departments: null,
              complaint_feedback: [],
              closure_type: null,
              complaint_media: ["1/own.webp", "2/other.webp", "1/../2/other.webp"].map(
                (storage_path) => ({
                  storage_path,
                  bucket_name: "resolution-evidence",
                  media_type: "resolution_evidence",
                }),
              ),
            },
          }),
        }),
      }),
    }),
  }),
}));

it("returns the Kannada public remark alongside the English tracking remark", async () => {
  const result = await getTrackedComplaint("verified-session");
  expect(result.resolutionNotes).toBeNull();
  expect(signed).not.toHaveBeenCalled();
  expect(result.timeline).toEqual([
    { status: "in_progress", remarks: "Work started", remarksKn: "ಕೆಲಸ ಆರಂಭವಾಗಿದೆ", at: "2026-12-24" },
  ]);
});

it("signs only the verified complaint's resolution evidence", async () => {
  view.status = "resolved";
  await expect(getTrackedComplaint(undefined)).rejects.toMatchObject({ statusCode: 401 });
  expect(signed).not.toHaveBeenCalled();
  const result = await getTrackedComplaint("verified-session");
  expect(signed).toHaveBeenCalledWith(["1/own.webp"], 900);
  expect(result.resolutionPhotos).toEqual(["signed"]);
  expect(result.resolutionNotes).toBe("draft");
});
