import type { ContentVisibility, PortfolioCollection, StaffRole } from "@/types/domain";

export const STAFF_ROLES: readonly StaffRole[] = [
  "super_admin",
  "complaint_officer",
  "content_editor",
] as const;

export const PORTFOLIO_COLLECTIONS: readonly PortfolioCollection[] = [
  "completed_works",
  "functions_inaugurations",
  "public_meetings",
  "upcoming_projects",
] as const;

export const CONTENT_VISIBILITIES: readonly ContentVisibility[] = [
  "draft",
  "published",
  "archived",
] as const;
