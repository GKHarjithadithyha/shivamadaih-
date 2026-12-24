import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/v1/health/route";

describe("GET /api/v1/health", () => {
  it("returns healthy status JSON with ISO timestamp and no-store cache header", async () => {
    const response = await GET(new Request("http://localhost:3000/api/v1/health"), {});

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = (await response.json()) as {
      success: boolean;
      status: string;
      timestamp: string;
    };

    expect(body.success).toBe(true);
    expect(body.status).toBe("healthy");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });
});
