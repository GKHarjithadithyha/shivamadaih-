import type { BilingualText, ComplaintStatus } from "@/types/domain";

/** What a verified citizen sees about their own complaint. No staff names or internal notes. */
export interface TrackedComplaint {
  reference: string;
  status: ComplaintStatus;
  department: BilingualText | null;
  externalReference: string | null;
  resolutionNotes: string | null;
  timeline: {
    status: ComplaintStatus;
    remarks: string | null;
    remarksKn?: string | null;
    at: string;
  }[];
  /** Short-lived links to photographs of the finished work. */
  resolutionPhotos: string[];
  feedback: { rating: number; feedback: string | null }[];
  canReopen: boolean;
}

export interface CitizenComplaint {
  reference: string;
  status: ComplaintStatus;
  at: string;
  category: { en: string; kn: string };
}
