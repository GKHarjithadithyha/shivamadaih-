import { describe, expect, it } from "vitest";

import fs from "node:fs";
import path from "node:path";

import {
  planGallery,
  stableUuid,
  type Existing,
  type FileFacts,
  type Manifest,
} from "@/scripts/gallery-plan";

const manifest: Manifest = {
  albums: [
    {
      id: "gallery-work",
      category: "Work",
      title: "Development Works",
      titleKn: "ಕಾರ್ಯ",
      photos: ["work-01", "work-02"],
    },
  ],
  images: [
    {
      id: "work-01",
      category: "Work",
      approved: true,
      location: " Near K.L. Interior ",
      locationKn: "",
    },
    { id: "work-02", category: "Work" },
  ],
};
const facts = (sha: string): FileFacts => ({
  sha256: sha.repeat(64),
  size: 10,
  width: 4,
  height: 3,
  embedded: false,
});
const files = () =>
  new Map<string, FileFacts | null>([
    ["work-01", facts("a")],
    ["work-02", facts("b")],
  ]);
const none = (): Existing => ({
  mediaBySha: new Map(),
  rowAtPath: new Map(),
  objectAtPath: new Map(),
  albumIds: new Set(),
});

describe("gallery import plan", () => {
  it("uploads new photographs and creates a draft album in manifest order", () => {
    const plan = planGallery(manifest, files(), none());
    expect(plan.photos.map((step) => step.action)).toEqual(["upload", "upload"]);
    const [first, second] = plan.photos;
    if (first?.action !== "upload" || second?.action !== "upload") throw new Error("unexpected");
    expect(first.row).toMatchObject({
      bucket_name: "public-portfolio",
      storage_path: "gallery/work-01.webp",
      category: "development_work",
      approval_status: "approved",
      location_en: "Near K.L. Interior",
      location_kn: null,
    });
    // Only an explicit approval in the manifest approves a photograph.
    expect(second.row.approval_status).toBe("pending");
    const [album] = plan.albums;
    if (album?.action !== "create") throw new Error("unexpected");
    expect(album.row).toEqual({
      id: stableUuid("gallery-album:gallery-work"),
      title_en: "Development Works",
      title_kn: "ಕಾರ್ಯ",
      category: "development_work",
      publication_status: "draft",
    });
    expect(album.mediaIds).toEqual([first.row.id, second.row.id]);
  });

  it("reuses existing records and leaves an imported album alone", () => {
    const existing = none();
    existing.mediaBySha.set("a".repeat(64), "existing-id");
    existing.objectAtPath.set("gallery/work-02.webp", "b".repeat(64));
    existing.albumIds.add(stableUuid("gallery-album:gallery-work"));
    const plan = planGallery(manifest, files(), existing);
    expect(plan.photos.map((step) => step.action)).toEqual(["reuse", "record"]);
    expect(plan.albums[0]?.action).toBe("keep");
  });

  it("refuses to replace a different file or record, metadata and unknown categories", () => {
    const existing = none();
    existing.objectAtPath.set("gallery/work-01.webp", "c".repeat(64));
    existing.rowAtPath.set("gallery/work-02.webp", "d".repeat(64));
    expect(planGallery(manifest, files(), existing).photos.map((step) => step.action)).toEqual([
      "refuse",
      "refuse",
    ]);

    const withGps = files();
    withGps.set("work-01", { ...facts("a"), embedded: true });
    withGps.set("work-02", null);
    const plan = planGallery(manifest, withGps, none());
    expect(plan.photos.map((step) => step.action)).toEqual(["refuse", "refuse"]);
    expect(plan.albums[0]?.action).toBe("blocked");

    const odd = planGallery(
      { ...manifest, images: [{ id: "work-01", category: "Party" }] },
      files(),
      none(),
    );
    expect(odd.photos[0]).toMatchObject({ action: "refuse", reason: 'unknown category "Party"' });
  });

  it("makes stable version-5 style UUIDs", () => {
    expect(stableUuid("x")).toBe(stableUuid("x"));
    expect(stableUuid("x")).not.toBe(stableUuid("y"));
    expect(stableUuid("x")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("plans the bundled manifest without refusals", () => {
    const dir = path.resolve("public/gallery");
    const bundled = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")) as Manifest;
    const all = new Map(
      bundled.images.map((image, i) => [
        image.id,
        { ...facts("0"), sha256: i.toString(16).padStart(64, "0") },
      ]),
    );
    const plan = planGallery(bundled, all, none());
    expect(plan.photos).toHaveLength(30);
    expect(plan.photos.every((step) => step.action === "upload")).toBe(true);
    expect(plan.albums.map((step) => step.action)).toEqual(["create", "create", "create"]);
    expect(
      plan.albums.map((step) => (step.action === "create" ? step.row.category : null)),
    ).toEqual(["development_work", "function_inauguration", "public_meeting"]);
  });
});
