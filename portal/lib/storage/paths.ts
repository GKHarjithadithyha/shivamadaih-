import { createStorageObjectKey } from "@/lib/utils/id";
import { ValidationError } from "@/lib/utils/errors";

const SAFE_SEGMENT_PATTERN = /^[a-z0-9][a-z0-9_-]*$/i;

export function sanitizePathSegment(segment: string): string {
  const trimmed = segment.trim();
  if (!SAFE_SEGMENT_PATTERN.test(trimmed)) {
    throw new ValidationError(`Invalid storage path segment: ${segment}`);
  }
  return trimmed;
}

export function buildStorageObjectPath(options: {
  folder: string;
  extension: "webp" | "pdf";
  subFolder?: string;
}): string {
  const parts = [sanitizePathSegment(options.folder)];
  if (options.subFolder) {
    parts.push(sanitizePathSegment(options.subFolder));
  }
  parts.push(`${createStorageObjectKey()}.${options.extension}`);
  return parts.join("/");
}
