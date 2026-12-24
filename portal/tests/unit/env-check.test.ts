import { describe, expect, it } from "vitest";

import { checkEnvironment, formatReport } from "@/lib/validation/env-check";

// Synthetic values in the right shapes. None of them is a real credential.
const REF = "abcdefghijklmnopqrst";
const good = {
  NEXT_PUBLIC_SUPABASE_URL: `https://${REF}.supabase.co`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_syntheticPublicValue123",
  SUPABASE_SECRET_KEY: "sb_secret_syntheticSecretValue456",
  APP_URL: "https://portal.example.org",
  DATABASE_URL: `postgresql://postgres.${REF}:syntheticDbPass789@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=verify-full`,
  SUPABASE_PROJECT_REF: REF,
  TWILIO_ACCOUNT_SID: `AC${"a".repeat(32)}`,
  TWILIO_AUTH_TOKEN: "b".repeat(32),
  TWILIO_VERIFY_SERVICE_SID: `VA${"c".repeat(32)}`,
};
const status = (values: Record<string, string>, name: string) =>
  checkEnvironment(values).rows.find((row) => row.name === name)?.status;

describe("environment check", () => {
  it("passes a complete synthetic set and chooses Twilio Verify", () => {
    const report = checkEnvironment(good);
    expect(report.problems).toBe(0);
    expect(report.smsProvider).toBe("Twilio Verify");
  });

  it("never prints a value or any part of one", () => {
    const leaky = {
      ...good,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: good.SUPABASE_SECRET_KEY,
      APP_URL: "http://portal.example.org",
    };
    const text = formatReport(checkEnvironment(leaky));
    for (const value of Object.values(leaky)) {
      for (const piece of [value, value.slice(0, 12), value.slice(-8)])
        expect(text).not.toContain(piece);
    }
    expect(text).not.toContain("syntheticDbPass789");
  });

  it("flags missing, placeholder and malformed values, and a secret in a public variable", () => {
    const { NEXT_PUBLIC_SUPABASE_URL: _url, ...rest } = good;
    expect(status(rest, "NEXT_PUBLIC_SUPABASE_URL")).toBe("missing");
    expect(status({ ...good, SUPABASE_SECRET_KEY: "your-secret-key" }, "SUPABASE_SECRET_KEY")).toBe(
      "placeholder",
    );
    expect(
      status(
        { ...good, SUPABASE_SECRET_KEY: good.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
        "SUPABASE_SECRET_KEY",
      ),
    ).toBe("invalid format");
    expect(
      status(
        { ...good, DATABASE_URL: `${good.DATABASE_URL.split("?")[0]}?sslmode=disable` },
        "DATABASE_URL",
      ),
    ).toBe("invalid format");
    const exposed = checkEnvironment({
      ...good,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: good.SUPABASE_SECRET_KEY,
    });
    expect(
      exposed.crossChecks.some((c) => !c.ok && c.note.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY")),
    ).toBe(true);
  });

  it("treats a half-filled Twilio set as a problem and falls back to a complete webhook", () => {
    const { TWILIO_AUTH_TOKEN: _token, ...partial } = good;
    expect(checkEnvironment(partial).problems).toBeGreaterThan(0);
    const {
      TWILIO_ACCOUNT_SID: _a,
      TWILIO_AUTH_TOKEN: _b,
      TWILIO_VERIFY_SERVICE_SID: _c,
      ...noTwilio
    } = good;
    const webhook = checkEnvironment({
      ...noTwilio,
      SMS_WEBHOOK_URL: "https://sms.example.org/send",
      SMS_WEBHOOK_TOKEN: "synthetic",
    });
    expect(webhook.smsProvider).toBe("webhook");
    expect(webhook.problems).toBe(0);
  });

  it("reports a project ref that differs between variables", () => {
    const report = checkEnvironment({ ...good, SUPABASE_PROJECT_REF: "zyxwvutsrqponmlkjihg" });
    expect(report.crossChecks[0]?.ok).toBe(false);
  });
});
