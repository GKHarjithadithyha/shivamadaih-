export type Locale = "en" | "kn";

export interface BilingualText {
  en: string;
  kn: string;
}

export type StaffRole = "super_admin" | "complaint_officer" | "content_editor";

export type ActorType = "visitor" | "verified_resident" | StaffRole;

export type PortfolioCollection =
  "completed_works" | "functions_inaugurations" | "public_meetings" | "upcoming_projects";

export type ContentVisibility = "draft" | "published" | "archived";

export type ComplaintCategory =
  | "roads"
  | "water"
  | "electricity"
  | "streetlights"
  | "garbage"
  | "drainage_sewage"
  | "public_infrastructure"
  | "parks_playgrounds"
  | "health"
  | "education"
  | "government_schemes"
  | "traffic"
  | "other";

export type ComplaintStatus =
  | "received"
  | "under_review"
  | "forwarded"
  | "acknowledged"
  | "assigned"
  | "in_progress"
  | "action_taken"
  | "resolved"
  | "closed"
  | "reopened";

export type StorageBucket =
  | "public-portfolio"
  | "profile-images"
  | "website-assets"
  | "publications"
  | "original-photos"
  | "complaint-evidence"
  | "resolution-evidence";

export type PostCategory = "development_work" | "function_inauguration" | "public_meeting";

export type PublicationStatus = ContentVisibility;

export type ProjectStatus = "proposed" | "approved" | "upcoming" | "in_progress" | "completed";

export type ComplaintMediaType = "complaint_evidence" | "resolution_evidence";

export type ComplaintPriority = "low" | "normal" | "high" | "urgent";
