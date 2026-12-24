import { describe, expect, it } from "vitest";

import { buildPgSsl } from "../../scripts/pg-ssl";

describe("buildPgSsl", () => {
  it("keeps verification on without a CA path", () => {
    expect(buildPgSsl(undefined)).toEqual({ rejectUnauthorized: true });
  });

  it("fails loudly for a missing or non-PEM certificate", () => {
    expect(() => buildPgSsl("./certs/does-not-exist.crt")).toThrow("not found");
    expect(() => buildPgSsl("./package.json")).toThrow("not a PEM");
  });
});
