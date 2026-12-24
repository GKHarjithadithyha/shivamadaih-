import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { optimizeImageToWebp } from "@/lib/storage/image-optimizer";
import { buildStorageObjectPath, sanitizePathSegment } from "@/lib/storage/paths";
import {
  detectImageMimeType,
  validateImageUpload,
  validatePdfUpload,
} from "@/lib/storage/validation";

describe("media validation, storage paths, and WebP optimization", () => {
  it("validates image magic bytes and rejects spoofed or oversized files", async () => {
    const pngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 30, g: 120, b: 200 },
      },
    })
      .png()
      .toBuffer();

    expect(detectImageMimeType(pngBuffer)).toBe("image/png");
    expect(validateImageUpload({ buffer: pngBuffer, declaredMimeType: "image/png" })).toBe(
      "image/png",
    );

    expect(() =>
      validateImageUpload({ buffer: pngBuffer, declaredMimeType: "image/jpeg" }),
    ).toThrow();

    expect(() =>
      validateImageUpload({
        buffer: Buffer.from("not-an-image"),
        declaredMimeType: "image/png",
      }),
    ).toThrow();

    expect(() =>
      validateImageUpload({
        buffer: pngBuffer,
        declaredMimeType: "image/png",
        maxBytes: 10,
      }),
    ).toThrow();
  });

  it("validates PDF signature", () => {
    const validPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", "utf8");
    expect(validatePdfUpload({ buffer: validPdf, declaredMimeType: "application/pdf" })).toBe(
      "application/pdf",
    );

    expect(() =>
      validatePdfUpload({
        buffer: Buffer.from("<html>fake</html>"),
        declaredMimeType: "application/pdf",
      }),
    ).toThrow();
  });

  it("optimizes images to WebP and strips EXIF metadata", async () => {
    const jpegWithExif = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 3,
        background: { r: 200, g: 100, b: 50 },
      },
    })
      .withExif({ IFD0: { ImageDescription: "Private Camera Metadata" } })
      .jpeg()
      .toBuffer();

    const optimized = await optimizeImageToWebp(jpegWithExif, { maxWidth: 60, maxHeight: 60 });

    expect(optimized.mimeType).toBe("image/webp");
    expect(detectImageMimeType(optimized.buffer)).toBe("image/webp");
    expect(optimized.width).toBe(60);
    expect(optimized.height).toBe(40);

    const metadata = await sharp(optimized.buffer).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.exif).toBeUndefined();
  });

  it("builds safe storage object paths and rejects traversal segments", () => {
    const objectPath = buildStorageObjectPath({
      folder: "portfolio",
      subFolder: "completed_works",
      extension: "webp",
    });
    expect(objectPath).toMatch(/^portfolio\/completed_works\/[A-Za-z0-9]+\.webp$/);

    expect(() => sanitizePathSegment("../secrets")).toThrow();
    expect(() => sanitizePathSegment("folder/nested")).toThrow();
  });
});
