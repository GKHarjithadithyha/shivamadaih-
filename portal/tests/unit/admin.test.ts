import fs from "node:fs";

import { describe, expect, it } from "vitest";

import { safeAdminPath } from "@/lib/auth/redirect";
import { containsAny } from "@/lib/supabase/search";
import { postInputSchema, type PostInput } from "@/modules/cms/schema";
import { COMPLAINT_STATUSES } from "@/constants";
import { nextStatuses, statusLabel, TRANSITIONS } from "@/modules/complaints/workflow";
import { siteSettingsSchema, socialLinkSchema } from "@/modules/settings/schema";

const ID = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000b";

describe("safeAdminPath", () => {
  it("keeps admin paths and refuses every other destination", () => {
    expect(safeAdminPath("/admin/complaints?status=pending")).toBe(
      "/admin/complaints?status=pending",
    );
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/admin//evil.example",
      "/admin/../x",
      "/other",
      "/admin/\\evil",
      undefined,
    ]) {
      expect(safeAdminPath(value), String(value)).toBe("/admin/dashboard");
    }
  });
});

describe("containsAny", () => {
  it("cannot be escaped into another filter", () => {
    expect(containsAny(["a", "b"], "x")).toBe('a.ilike."%x%",b.ilike."%x%"');
    expect(containsAny(["a"], '",id.gt.0')).toBe('a.ilike."%\\",id.gt.0%"');
    expect(containsAny(["a"], "50%")).toBe('a.ilike."%50\\\\%%"');
  });
});

describe("complaint workflow", () => {
  it("offers exactly the transitions the database enforces", () => {
    const sql = fs.readFileSync(
      "supabase/migrations/20261227000100_action_taken_status.sql",
      "utf8",
    );
    const inDatabase = Object.fromEntries(
      [...sql.matchAll(/when '(\w+)'\s+then array\[([^\]]+)\]/g)].map((match) => [
        match[1],
        [...match[2]!.matchAll(/\w+/g)].map(([status]) => status),
      ]),
    );
    expect(TRANSITIONS).toEqual(inDatabase);
  });

  it("offers only the simplified steps, and every older status leads into them", () => {
    expect(nextStatuses("received")).toEqual(["under_review"]);
    expect(nextStatuses("under_review")).toEqual(["in_progress", "action_taken", "resolved"]);
    expect(nextStatuses("in_progress")).toEqual(["action_taken", "resolved"]);
    expect(nextStatuses("action_taken")).toEqual(["resolved"]);
    for (const status of ["forwarded", "acknowledged", "assigned", "reopened"] as const) {
      expect(nextStatuses(status), status).toContain("in_progress");
    }
    const offered = COMPLAINT_STATUSES.flatMap(nextStatuses);
    for (const old of ["forwarded", "acknowledged", "assigned"]) expect(offered).not.toContain(old);
  });

  it("names the steps as staff and citizens know them", () => {
    expect(["under_review", "in_progress", "action_taken", "urgent"].map(statusLabel)).toEqual([
      "Under Review",
      "Action Initiated",
      "Action Taken",
      "Urgent",
    ]);
  });
});

describe("post input", () => {
  const post: PostInput = {
    id: null,
    section: "works",
    projectStatus: "completed",
    titleEn: "",
    titleKn: "ರಸ್ತೆ",
    descriptionEn: "",
    descriptionKn: "",
    publicationStatus: "draft",
    isFeatured: false,
    mediaIds: [ID],
    coverId: ID,
    tagIds: [],
    expectedUpdatedAt: null,
    completePublish: null,
  };
  it("accepts a Kannada-only post and stores blanks as null", () => {
    expect(postInputSchema.parse(post)).toMatchObject({ titleEn: null, titleKn: "ರಸ್ತೆ" });
  });
  it.each<[string, Partial<PostInput>]>([
    ["no title", { titleKn: "  " }],
    ["a cover outside the post", { coverId: OTHER }],
    ["a repeated photograph", { mediaIds: [ID, ID] }],
    ["a status from another section", { projectStatus: "upcoming" }],
    ["a project status on an event", { section: "events" }],
    ["an unknown section", { section: "toString" as "works" }],
    ["completing an unsaved project", { completePublish: true }],
  ])("rejects %s", (_name, change) => {
    expect(postInputSchema.safeParse({ ...post, ...change }).success).toBe(false);
  });
});

describe("settings", () => {
  it("allows only https social links", () => {
    expect(socialLinkSchema.parse("")).toBeNull();
    expect(socialLinkSchema.safeParse("https://facebook.com/x").success).toBe(true);
    for (const link of ["javascript:alert(1)", "http://facebook.com", "facebook.com"]) {
      expect(socialLinkSchema.safeParse(link).success, link).toBe(false);
    }
  });
  it("reports a readable message", () => {
    const result = siteSettingsSchema.shape.contact_phone.safeParse("abc");
    expect(result.error?.issues[0]?.message).toBeDefined();
  });
});
