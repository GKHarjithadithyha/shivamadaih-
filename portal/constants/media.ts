import type { StorageBucket } from "@/types/domain";

export const STORAGE_BUCKETS: Record<
  | "PUBLIC_PORTFOLIO"
  | "PROFILE_IMAGES"
  | "WEBSITE_ASSETS"
  | "PUBLICATIONS"
  | "ORIGINAL_PHOTOS"
  | "COMPLAINT_EVIDENCE"
  | "RESOLUTION_EVIDENCE",
  StorageBucket
> = {
  PUBLIC_PORTFOLIO: "public-portfolio",
  PROFILE_IMAGES: "profile-images",
  WEBSITE_ASSETS: "website-assets",
  PUBLICATIONS: "publications",
  ORIGINAL_PHOTOS: "original-photos",
  COMPLAINT_EVIDENCE: "complaint-evidence",
  RESOLUTION_EVIDENCE: "resolution-evidence",
} as const;

export interface ExpectedBucketSpec {
  name: StorageBucket;
  public: boolean;
}

export const EXPECTED_STORAGE_BUCKETS: readonly ExpectedBucketSpec[] = [
  { name: "public-portfolio", public: true },
  { name: "profile-images", public: true },
  { name: "website-assets", public: true },
  { name: "publications", public: true },
  { name: "original-photos", public: false },
  { name: "complaint-evidence", public: false },
  { name: "resolution-evidence", public: false },
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = ["application/pdf"] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];
export type AllowedDocumentMimeType = (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const WEBP_OPTIMIZATION_DEFAULTS = {
  quality: 82,
  maxWidth: 1920,
  maxHeight: 1920,
  effort: 4,
} as const;
