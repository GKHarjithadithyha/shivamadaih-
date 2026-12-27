import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

const root = path.join(process.cwd(), "public", "gallery");
const folders = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe.each(folders)("%s photographs", (folder) => {
  const manifest = JSON.parse(readFileSync(path.join(root, folder, "manifest.json"), "utf8")) as {
    id: string;
    width: number;
    height: number;
  }[];
  const names = manifest.map(({ id }) => `${id}.webp`).sort();

  // A file left in the folder but not listed would still be public.
  it("serves exactly the listed photographs and thumbnails", () => {
    expect(readdirSync(path.join(root, folder, "full")).sort()).toEqual(names);
    expect(readdirSync(path.join(root, folder, "thumbs")).sort()).toEqual(names);
  });

  // .gitignore lists what may be committed; a folder missing there never reaches the site.
  it("is not left out of Git", () => {
    expect(readFileSync(".gitignore", "utf8")).toContain(`!/public/gallery/${folder}/`);
  });

  it("are sharp enough, WebP, without metadata and not repeated", async () => {
    const hashes = new Set<string>();
    for (const { id, width, height } of manifest) {
      expect(Math.max(width, height), id).toBeGreaterThan(160);
      for (const [size, edge] of [
        ["full", 1600],
        ["thumbs", 600],
      ] as const) {
        const file = readFileSync(path.join(root, folder, size, `${id}.webp`));
        const info = await sharp(file).metadata();
        expect(info.format, id).toBe("webp");
        expect(Math.max(info.width, info.height), id).toBeLessThanOrEqual(edge);
        expect(info.exif ?? info.xmp ?? info.icc, id).toBeUndefined();
        if (size === "full") {
          expect([info.width, info.height], id).toEqual([width, height]);
          hashes.add(createHash("sha256").update(file).digest("hex"));
        }
      }
    }
    expect(hashes.size).toBe(manifest.length);
  });
});

describe("excluded photograph", () => {
  // A receipt with private details came with the work photographs. It must never be public.
  it("keeps it out of public/", () => {
    const files = readdirSync("public", { recursive: true, encoding: "utf8" });
    expect(files.filter((file) => file.includes("3f5be00d1ed68fd4def99527"))).toEqual([]);
  });
});
