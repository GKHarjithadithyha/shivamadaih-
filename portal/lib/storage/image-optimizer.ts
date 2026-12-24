import "server-only";

import sharp from "sharp";

import { WEBP_OPTIMIZATION_DEFAULTS } from "@/constants/media";
import { UnsupportedMediaTypeError } from "@/lib/utils/errors";

export interface ImageOptimizationOptions {
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
  effort?: number;
}

export interface OptimizedWebpImage {
  buffer: Buffer;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: "image/webp";
}

/**
 * Normalizes and compresses an uploaded image buffer to WebP.
 * EXIF/IPTC/XMP metadata is stripped automatically to protect resident and location privacy.
 */
export async function optimizeImageToWebp(
  inputBuffer: Buffer,
  options: ImageOptimizationOptions = {},
): Promise<OptimizedWebpImage> {
  const quality = options.quality ?? WEBP_OPTIMIZATION_DEFAULTS.quality;
  const maxWidth = options.maxWidth ?? WEBP_OPTIMIZATION_DEFAULTS.maxWidth;
  const maxHeight = options.maxHeight ?? WEBP_OPTIMIZATION_DEFAULTS.maxHeight;
  const effort = options.effort ?? WEBP_OPTIMIZATION_DEFAULTS.effort;

  try {
    const pipeline = sharp(inputBuffer, { failOn: "error" })
      .rotate()
      .resize({
        width: maxWidth,
        height: maxHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality, effort });

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

    return {
      buffer: data,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
      mimeType: "image/webp",
    };
  } catch (error) {
    throw new UnsupportedMediaTypeError("Unable to decode or process uploaded image", error);
  }
}
