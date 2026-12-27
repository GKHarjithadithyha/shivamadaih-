import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { updateStatus, closeComplaint } from "@/modules/complaints/actions";
import { respondToComplaint } from "@/modules/complaints/public-service";
import { POST } from "@/app/api/v1/complaints/route";

const id = "00000000-0000-4000-8000-000000000001";
const service = "MG" + "1".repeat(32);
const rpc = vi.fn();
const insert = vi.fn();
const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
const request = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/config/env", () => ({ getSupabaseAdminEnv: () => ({ supabaseSecretKey: "test" }) }));
vi.mock("@/lib/auth/staff", () => ({ requireStaff: () => ({ id }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ rpc, from: () => ({ insert, update }) }),
}));
beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "AC" + "0".repeat(32));
  vi.stubEnv("TWILIO_AUTH_TOKEN", "synthetic");
  vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", "");
  vi.stubEnv("TWILIO_MESSAGING_SERVICE_SID", service);
  vi.stubEnv("SMS_WEBHOOK_URL", "http://127.0.0.1:9123/sms");
  vi.stubEnv("SMS_WEBHOOK_TOKEN", "synthetic");
  vi.stubGlobal("fetch", request);
  request.mockResolvedValue({ status: 201 });
  const claims = new Set<string>();
  insert.mockImplementation(({ id }) => {
    if (claims.has(id)) return { error: { code: "23505" } };
    claims.add(id);
    return { error: null };
  });
  rpc.mockImplementation((name, args) => ({
    data: {
      id,
      status: args.p_status ?? "closed",
      consent_at: "today",
      complaint_number: "RSM-2026-000001",
      phone: "9000000000",
    },
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function change(status: string, type = "duplicate") {
  const form = new FormData();
  form.set("id", id);
  form.set("status", status);
  form.set("remarks", "Done");
  form.set("type", type);
  form.set("reason", "Spam");
  form.set("duplicate", type === "duplicate" ? "RSM-2026-000002" : "");
  return status === "closed" ? closeComplaint(form) : updateStatus(form);
}
it("claims each significant status once after the RPC, including special closures", async () => {
  for (const status of ["in_progress", "action_taken", "resolved", "closed"]) {
    await Promise.all([change(status), change(status)]);
  }
  await change("under_review");
  expect(request).toHaveBeenCalledTimes(4);
  expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(insert.mock.invocationCallOrder[0]!);
  const [url, init] = request.mock.calls[0]!;
  expect(url).toMatch(/^https:\/\/api.twilio.com\/2010-04-01\/Accounts\/AC0{32}\/Messages.json$/);
  expect(init.signal).toBeInstanceOf(AbortSignal);
  expect(Object.fromEntries(init.body)).toEqual({
    MessagingServiceSid: service,
    To: "+919000000000",
    Body: "Complaint RSM-2026-000001 is now Action Initiated.",
  });
});
it("keeps the status on ambiguous delivery and database errors", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  request.mockRejectedValueOnce(new DOMException("private", "TimeoutError"));
  expect((await change("resolved")).ok).toBe(true);
  expect(update).toHaveBeenCalledWith({ delivery_status: "failed", sent_at: null });
  await change("resolved");
  insert.mockRejectedValueOnce(new Error("private"));
  expect((await change("closed")).ok).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});
it("skips disabled messaging and failed status writes", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "42501", message: "permission denied" } });
  expect((await change("resolved")).ok).toBe(false);
  vi.stubEnv("SMS_WEBHOOK_TOKEN", "");
  vi.stubEnv("TWILIO_MESSAGING_SERVICE_SID", "");
  expect((await change("resolved")).ok).toBe(true);
  expect(insert).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});
it("throttles before reading an invalid submission", async () => {
  rpc.mockResolvedValueOnce({ data: false });
  const req = new Request("http://localhost", { method: "POST", body: "bad" });
  expect((await POST(req, {})).status).toBe(429);
  expect(req.bodyUsed).toBe(false);
  expect(rpc).toHaveBeenCalledWith("consume_rate_limit", expect.objectContaining({ p_limit: 60 }));
});

it("binds feedback to the verified session and rejects an absent cookie", async () => {
  const feedback = { choice: "feedback", rating: 4, note: null } as const;
  await expect(respondToComplaint(undefined, feedback)).rejects.toMatchObject({ statusCode: 401 });
  expect(insert).not.toHaveBeenCalled();
  rpc.mockResolvedValueOnce({ data: [{ complaint_id: id }] }).mockResolvedValueOnce({ data: true });
  insert.mockReturnValueOnce({ select: () => ({ single: () => ({ data: { id } }) }) });
  await respondToComplaint("session", feedback);
  expect(insert).toHaveBeenCalledWith({ complaint_id: id, rating: 4, feedback: null });
});

it("skips spam before claiming or sending", async () => {
  expect((await change("closed", "spam")).ok).toBe(true);
  expect(insert).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

it("uses the authenticated webhook once when Messaging is absent", async () => {
  vi.stubEnv("TWILIO_MESSAGING_SERVICE_SID", "");
  request.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await change("resolved");
  await change("resolved");
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:9123/sms");
  expect(init.signal).toBeInstanceOf(AbortSignal);
  expect(init.headers.Authorization).toBe("Bearer synthetic");
  expect(JSON.parse(init.body)).toEqual({
    phone: "9000000000",
    type: "status",
    reference: "RSM-2026-000001",
    status: "resolved",
    message: "Complaint RSM-2026-000001 is now Resolved.",
  });
  expect(update).toHaveBeenCalledWith({ delivery_status: "sent", sent_at: expect.any(String) });
});
