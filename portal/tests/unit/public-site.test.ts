import { describe, expect, it, vi } from "vitest";

import { sendVerificationCode } from "@/lib/sms";
import {
  complaintSubmissionSchema,
  respondRequestSchema,
  trackRequestSchema,
} from "@/modules/complaints/public-schema";
import { clientAddress, startTracking } from "@/modules/complaints/public-service";
import { PAGE, pageHref, resolveSlug, SITE_PATHS } from "@/modules/site/pages";

describe("public addresses", () => {
  it("resolves every page in both languages back to itself", () => {
    SITE_PATHS.forEach((_, page) => {
      if (page === PAGE.admin) return;
      for (const kn of [false, true]) {
        const slug = pageHref(page, kn).split("/").filter(Boolean);
        expect(resolveSlug(slug)).toEqual({ page, kn });
      }
    });
    expect(resolveSlug()).toEqual({ page: PAGE.home, kn: false });
  });

  it("rejects unknown and nested addresses", () => {
    expect(resolveSlug(["nonsense"])).toBeNull();
    expect(resolveSlug(["about", "x"])).toBeNull();
    expect(resolveSlug(["kn", "kn"])).toBeNull();
  });
});

describe("complaint form input", () => {
  const valid = {
    name: " Synthetic ",
    phone: "9876500000",
    categoryId: "00000000-0000-4000-8000-000000000001",
    departmentId: "",
    description: "Synthetic text",
    address: "Ward 1",
    landmark: "",
    latitude: "",
    longitude: "",
    consent: "true",
    website: "",
  };
  const accepts = (change: object) =>
    complaintSubmissionSchema.safeParse({ ...valid, ...change }).success;

  it("turns empty optional fields into null and reads coordinates", () => {
    expect(complaintSubmissionSchema.parse(valid)).toMatchObject({
      name: "Synthetic",
      departmentId: null,
      landmark: null,
      latitude: null,
      longitude: null,
    });
    expect(
      complaintSubmissionSchema.parse({ ...valid, latitude: "12.97", longitude: "77.59" }),
    ).toMatchObject({ latitude: 12.97, longitude: 77.59 });
  });

  it("rejects bad input, missing consent and form-filling robots", () => {
    for (const change of [
      { phone: "12345" },
      { phone: "1234567890" },
      { categoryId: "roads" },
      { departmentId: "x" },
      { description: "abc" },
      { address: " " },
      { consent: "false" },
      { consent: undefined },
      { latitude: " ", longitude: " " },
      { website: "https://spam.example" },
      { latitude: "91", longitude: "0" },
      { latitude: "12.97" },
    ]) {
      expect(accepts(change), JSON.stringify(change)).toBe(false);
    }
  });

  it("checks tracking and response input", () => {
    expect(
      trackRequestSchema.parse({ reference: " rsm-2026-000001 ", phone: "9876500000" }).reference,
    ).toBe("RSM-2026-000001");
    expect(trackRequestSchema.safeParse({ reference: "1", phone: "9876500000" }).success).toBe(
      false,
    );
    expect(respondRequestSchema.safeParse({ choice: "feedback", rating: 6 }).success).toBe(false);
    expect(respondRequestSchema.safeParse({ choice: "reopen", note: " " }).success).toBe(false);
  });
});

describe("tracking safeguards", () => {
  it("trusts only the address added by the nearest proxy", () => {
    const from = (value?: string) =>
      clientAddress(
        new Request("http://x", { headers: value ? { "x-forwarded-for": value } : {} }),
      );
    expect(from("6.6.6.6, 203.0.113.7")).toBe("203.0.113.7");
    expect(from()).toBe("unknown");
  });

  it("refuses to start without an SMS provider, and never sends codes over plain http", async () => {
    const request = vi.spyOn(globalThis, "fetch");
    vi.stubEnv("SMS_WEBHOOK_TOKEN", "test");
    for (const url of ["", "http://sms.example/send"]) {
      vi.stubEnv("SMS_WEBHOOK_URL", url);
      await expect(startTracking("x", "RSM-2026-000001", "9876500000")).rejects.toMatchObject({
        statusCode: 503,
      });
      await expect(sendVerificationCode("9876500000", "123456")).rejects.toThrow();
    }
    expect(request).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
