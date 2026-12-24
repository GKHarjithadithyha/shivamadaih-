import { it, expect, vi } from "vitest";
import { requireStaff } from "@/lib/auth/staff";
import { AuthorizationError } from "@/lib/utils/errors";
import { POST as pdf } from "@/app/api/v1/admin/publications/[id]/pdf/route";
import { GET as download } from "@/app/api/v1/publications/[id]/download/route";
import { GET as report } from "@/app/api/v1/admin/complaints/export/route";
import { POST as media } from "@/app/api/v1/admin/media/route";
vi.mock("@/lib/auth/staff", () => ({ requireStaff: vi.fn() }));
const rpc = vi.fn();
vi.mock("@/lib/supabase/public", () => ({
  createSupabasePublicClient: () => ({
    rpc,
    from: () => ({
      select() {
        return this;
      },
      eq() {
        return this;
      },
      is() {
        return this;
      },
      single: async () => ({
        data: null,
        error: { code: "PGRST116", message: "No visible publication" },
      }),
    }),
  }),
}));
const context = { params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000001" }) };
const req = new Request("http://localhost/");
it("checks upload permissions before reading the body", async () => {
  vi.mocked(requireStaff).mockRejectedValue(new AuthorizationError("Denied"));
  expect((await pdf(req, context)).status).toBe(403);
  expect(requireStaff).toHaveBeenCalledWith("publications:manage");
  expect((await media(req, context)).status).toBe(403);
  expect(requireStaff).toHaveBeenCalledWith("media:manage");
});
it("denies exports to complaint officers", async () => {
  vi.mocked(requireStaff).mockResolvedValue({
    id: "officer",
    name: "Officer",
    email: "",
    roles: ["complaint_officer"],
  });
  expect((await report(req, {})).status).toBe(403);
});
it("does not count or redirect unavailable downloads", async () => {
  const result = await download(req, context);
  expect(result.status).toBe(404);
  expect(result.headers.has("location")).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
});
