import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  checkTwilioVerification,
  sendVerificationCode,
  smsProvider,
  startTwilioVerification,
} from "@/lib/sms";
import {
  citizenPhone,
  startCitizenCode,
  startTracking,
  verifyCitizenCode,
  verifyTracking,
} from "@/modules/complaints/public-service";

// Synthetic credentials in the right shape. They reach no real service: fetch is mocked.
const ACCOUNT = `AC${"0".repeat(32)}`;
const SERVICE = `VA${"1".repeat(32)}`;
const TOKEN = "synthetic-token";
const PHONE = "9876500000";
const CODE = "123456";
const CHALLENGE = "00000000-0000-4000-8000-000000000001";

const hash = (value: string) => createHmac("sha256", "test-only").update(value).digest("hex");

vi.mock("@/config/env", () => ({
  getSupabaseAdminEnv: () => ({ supabaseSecretKey: "test-only" }),
}));

const later = vi.hoisted(() => ({ tasks: [] as (() => unknown)[] }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  after: (task: () => unknown) => later.tasks.push(task),
}));

const db = vi.hoisted(() => ({
  calls: [] as { name: string; args: Record<string, unknown> }[],
  limited: false,
  matched: true,
  phone: "9876500000" as string | null,
  verified: true,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    rpc(name: string, args: Record<string, unknown>) {
      db.calls.push({ name, args });
      const data = {
        consume_rate_limit: !db.limited,
        create_tracking_challenge: db.matched,
        get_tracking_challenge_phone: db.phone,
        verify_tracking_challenge: db.verified,
      }[name];
      return { data, error: null };
    },
  }),
}));

const answer = (status: number, body?: object) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(body ? JSON.stringify(body) : null, { status }));
const sent = (request: ReturnType<typeof answer>, call = 0) => {
  const [url, init] = request.mock.calls[call] as [string, RequestInit];
  return { url, init, form: Object.fromEntries(init.body as URLSearchParams) };
};
const called = (name: string) => db.calls.filter((call) => call.name === name);

beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", ACCOUNT);
  vi.stubEnv("TWILIO_AUTH_TOKEN", TOKEN);
  vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", SERVICE);
  vi.stubEnv("SMS_WEBHOOK_URL", "https://sms.example/send");
  vi.stubEnv("SMS_WEBHOOK_TOKEN", "synthetic");
  Object.assign(db, { calls: [], limited: false, matched: true, phone: PHONE, verified: true });
  later.tasks = [];
});
afterEach(() => vi.unstubAllEnvs());

describe("Twilio Verify client", () => {
  it("prefers Twilio when all three variables are well formed, then the webhook", () => {
    expect(smsProvider()).toBe("twilio");
    vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", "VA123");
    expect(smsProvider()).toBe("webhook");
    vi.stubEnv("SMS_WEBHOOK_URL", "");
    expect(smsProvider()).toBeNull();
  });

  it("starts a verification for the international number with basic authentication", async () => {
    const request = answer(201, { status: "pending" });
    await startTwilioVerification(PHONE);
    const { url, init, form } = sent(request);
    expect(url).toBe(`https://verify.twilio.com/v2/Services/${SERVICE}/Verifications`);
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(new Headers(init.headers).get("authorization")).toBe(
      `Basic ${Buffer.from(`${ACCOUNT}:${TOKEN}`).toString("base64")}`,
    );
    expect(form).toEqual({ To: `+91${PHONE}`, Channel: "sms" });
  });

  it("reads every check outcome and never logs the number or the code", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const cases: [number, object | undefined, string][] = [
      [200, { status: "approved" }, "approved"],
      [200, { status: "pending" }, "rejected"],
      [200, { status: "canceled" }, "rejected"],
      [200, { status: "expired" }, "rejected"],
      [200, { status: "max_attempts_reached" }, "rejected"],
      [200, { status: "failed" }, "rejected"],
      [200, { status: "deleted" }, "rejected"],
      [200, { status: "unexpected" }, "unavailable"],
      [200, {}, "unavailable"],
      [400, undefined, "rejected"],
      [404, undefined, "rejected"],
      [429, undefined, "rejected"],
      [401, undefined, "unavailable"],
      [503, undefined, "unavailable"],
    ];
    for (const [status, body, expected] of cases) {
      const request = answer(status, body);
      await expect(checkTwilioVerification(PHONE, CODE)).resolves.toBe(expected);
      expect(sent(request).form).toEqual({ To: `+91${PHONE}`, Code: CODE });
      request.mockRestore();
    }
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new DOMException("late", "TimeoutError"));
    await expect(checkTwilioVerification(PHONE, CODE)).resolves.toBe("unavailable");
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain(PHONE);
    expect(logged).not.toContain(CODE);
    expect(logged).not.toContain(TOKEN);
  });
});

describe("tracking with Twilio Verify", () => {
  it("stores a hash no typed code can produce, and asks Twilio only for a matching number", async () => {
    vi.stubEnv("SMS_WEBHOOK_URL", "");
    vi.stubEnv("SMS_WEBHOOK_TOKEN", "");
    const request = answer(201, { status: "pending" });
    const { challenge } = await startTracking("203.0.113.7", "RSM-2026-000001", PHONE);
    const [created] = called("create_tracking_challenge");
    expect(created?.args.p_code_hash).toBe(hash(`twilio:${challenge}`));
    expect(request).not.toHaveBeenCalled();
    await Promise.all(later.tasks.map((task) => task()));
    expect(sent(request).url).toMatch(/\/Verifications$/);

    db.matched = false;
    later.tasks = [];
    await startTracking("203.0.113.7", "RSM-2026-000001", "9000000000");
    expect(later.tasks).toHaveLength(0);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("checks the code against the number of the open challenge, then opens a session", async () => {
    const request = answer(200, { status: "approved" });
    await expect(verifyTracking("203.0.113.7", CHALLENGE, CODE)).resolves.toEqual(
      expect.any(String),
    );
    expect(called("get_tracking_challenge_phone")[0]?.args).toEqual({ p_id: CHALLENGE });
    expect(sent(request).form).toEqual({ To: `+91${PHONE}`, Code: CODE });
    expect(called("verify_tracking_challenge")[0]?.args.p_code_hash).toBe(
      hash(`twilio:${CHALLENGE}`),
    );
  });

  it("lets the database count a refused code as a try", async () => {
    answer(200, { status: "pending" });
    db.verified = false;
    await expect(verifyTracking("203.0.113.7", CHALLENGE, CODE)).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(called("verify_tracking_challenge")[0]?.args.p_code_hash).toBe(
      hash(`code:${CHALLENGE}:${CODE}`),
    );
  });

  it("does not ask Twilio about a closed or unknown challenge", async () => {
    const request = answer(200, { status: "approved" });
    db.phone = null;
    await expect(verifyTracking("203.0.113.7", CHALLENGE, CODE)).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(request).not.toHaveBeenCalled();
    expect(called("verify_tracking_challenge")).toHaveLength(0);
  });

  it("keeps the try unused when Twilio does not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    answer(500);
    await expect(verifyTracking("203.0.113.7", CHALLENGE, CODE)).rejects.toMatchObject({
      statusCode: 503,
      code: "SMS_UNAVAILABLE",
    });
    expect(called("verify_tracking_challenge")).toHaveLength(0);
  });
});

it("fails before writes when no provider is configured", async () => {
  vi.stubEnv("TWILIO_AUTH_TOKEN", "");
  vi.stubEnv("SMS_WEBHOOK_URL", "");
  await expect(startTracking("ip", "RSM-2026-000001", PHONE)).rejects.toMatchObject({
    code: "SMS_NOT_CONFIGURED",
  });
  await expect(verifyTracking("ip", CHALLENGE, CODE)).rejects.toMatchObject({
    code: "SMS_NOT_CONFIGURED",
  });
  expect(db.calls).toHaveLength(0);
});

it("limits resends by phone and blocks throttled checks before Verify", async () => {
  const request = answer(201);
  await startTracking("ip", "RSM-2026-000001", PHONE);
  expect(called("consume_rate_limit")[1]?.args).toEqual({
    p_key_hash: hash("limit:track-phone:" + PHONE),
    p_limit: 1,
    p_window_seconds: 60,
  });
  db.limited = true;
  await expect(verifyTracking("ip", CHALLENGE, CODE)).rejects.toMatchObject({ statusCode: 429 });
  expect(request).not.toHaveBeenCalled();
});

it("bounds Verify start, check and OTP webhook requests and treats Verify timeouts as unavailable", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const timeout = vi.spyOn(AbortSignal, "timeout");
  const request = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new DOMException("late", "TimeoutError"));
  await expect(startTwilioVerification(PHONE)).resolves.toBe("unavailable");
  await expect(checkTwilioVerification(PHONE, CODE)).resolves.toBe("unavailable");
  await expect(sendVerificationCode(PHONE, CODE)).rejects.toMatchObject({ name: "TimeoutError" });
  expect(request).toHaveBeenCalledTimes(3);
  for (const [i, [, init]] of request.mock.calls.entries()) {
    expect(timeout).toHaveBeenNthCalledWith(i + 1, 10000);
    expect(init?.signal).toBe(timeout.mock.results[i]?.value);
  }
});

describe("citizen mobile sign-in", () => {
  const useTwilio = () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", ACCOUNT);
    vi.stubEnv("TWILIO_AUTH_TOKEN", TOKEN);
    vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", SERVICE);
  };

  it("signs in only after Twilio approves, and refuses an altered or foreign cookie", async () => {
    useTwilio();
    answer(200, { status: "approved" });
    const token = await verifyCitizenCode("1.2.3.4", PHONE, CODE, "0.twilio");
    expect(citizenPhone(token)).toBe(PHONE);
    expect(citizenPhone(token.replace(PHONE, "9876500001"))).toBeNull();
    expect(citizenPhone(`${PHONE}.9999999999.forged`)).toBeNull();
    expect(citizenPhone(undefined)).toBeNull();
  });

  it("refuses a wrong code", async () => {
    useTwilio();
    answer(200, { status: "pending" });
    await expect(verifyCitizenCode("1.2.3.4", PHONE, CODE, "0.twilio")).rejects.toThrow(
      "Invalid or expired code.",
    );
  });

  it("sends nothing once the number is rate limited", async () => {
    useTwilio();
    db.limited = true;
    const request = answer(201);
    await expect(startCitizenCode("1.2.3.4", PHONE)).rejects.toThrow("Too many requests");
    expect(request).not.toHaveBeenCalled();
    db.limited = false;
  });
});
