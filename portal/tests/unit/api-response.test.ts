import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import {
  AuthorizationError,
  ConfigurationError,
  ValidationError,
  normalizeError,
} from "@/lib/utils/errors";

describe("API response formatting and centralized error handling", () => {
  it("formats standardized success responses", async () => {
    const response = apiSuccess({
      message: "OK",
      data: { count: 2 },
      status: 201,
    });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.message).toBe("OK");
    expect(body.data).toEqual({ count: 2 });
    expect(typeof body.timestamp).toBe("string");
  });

  it("normalizes ZodError into 400 VALIDATION_ERROR with field details", () => {
    const schema = z.object({ title: z.object({ en: z.string().min(1) }) });
    const parsed = schema.safeParse({ title: { en: "" } });
    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      const normalized = normalizeError(parsed.error, "2026-12-23T00:00:00.000Z");
      expect(normalized.statusCode).toBe(400);
      expect(normalized.body.error.code).toBe("VALIDATION_ERROR");
      expect(normalized.body.error.details?.[0]?.field).toBe("title.en");
    }
  });

  it("exposes client errors while redacting internal and configuration errors", () => {
    const authErr = normalizeError(new AuthorizationError("Staff role required"));
    expect(authErr.statusCode).toBe(403);
    expect(authErr.body.error.message).toBe("Staff role required");

    const validationErr = normalizeError(new ValidationError("Bad payload"));
    expect(validationErr.statusCode).toBe(400);
    expect(validationErr.body.error.message).toBe("Bad payload");

    const configErr = normalizeError(new ConfigurationError("Missing SUPABASE_SECRET_KEY=xyz"));
    expect(configErr.statusCode).toBe(500);
    expect(configErr.body.error.code).toBe("CONFIGURATION_ERROR");
    expect(configErr.body.error.message).toBe("Internal server error");
  });

  it("catches unhandled exceptions inside withApiHandler without leaking details", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = withApiHandler(async () => {
      throw new Error("Sensitive DB connection string error");
    });

    const response = await handler(new Request("http://localhost:3000/api/v1/test"), {});
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("Internal server error");
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });
});
