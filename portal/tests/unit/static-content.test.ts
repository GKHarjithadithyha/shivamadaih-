import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PAGE } from "@/modules/site/pages";
import { STATIC_ALBUMS } from "@/modules/site/static-content";

const photos = STATIC_ALBUMS.flatMap((album) => album.photos);

describe("bundled photographs", () => {
  it("files the 30 curated photographs under their three section pages", () => {
    expect(STATIC_ALBUMS.map((album) => [album.page, album.photos.length])).toEqual([
      [PAGE.works, 10],
      [PAGE.inaugurations, 10],
      [PAGE.meetings, 10],
    ]);
    expect(new Set(photos.map((photo) => photo.url)).size).toBe(30);
    expect(STATIC_ALBUMS.every((album) => album.title.en && album.title.kn)).toBe(true);
    expect(photos.filter((photo) => photo.location.en && photo.location.kn)).toHaveLength(5);
  });

  it("points at files that are in public/, with their real shape", () => {
    for (const photo of photos) {
      for (const url of [photo.url, photo.thumb!]) {
        expect(existsSync(path.join(process.cwd(), "public", url)), url).toBe(true);
      }
      expect(photo.width).toBeGreaterThan(0);
      expect(photo.height).toBeGreaterThan(0);
    }
  });

  // Vercel serves public/<folder>/index.* at /<folder>, hiding the page of that name.
  it("keeps index files out of public/", () => {
    const files = readdirSync("public", { recursive: true, encoding: "utf8" });
    expect(files.filter((file) => /(^|[\\/])index\./.test(file))).toEqual([]);
  });
});
