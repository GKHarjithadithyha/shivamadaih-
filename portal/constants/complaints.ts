import type { ComplaintCategory, ComplaintStatus } from "@/types/domain";

export const COMPLAINT_CATEGORIES: readonly ComplaintCategory[] = [
  "roads",
  "water",
  "electricity",
  "streetlights",
  "garbage",
  "drainage_sewage",
  "public_infrastructure",
  "parks_playgrounds",
  "health",
  "education",
  "government_schemes",
  "traffic",
  "other",
] as const;

export const COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "received",
  "under_review",
  "forwarded",
  "acknowledged",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
  "reopened",
] as const;
