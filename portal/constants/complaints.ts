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

/** The normal order of a complaint. `in_progress` is shown as Action Initiated. */
export const COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "received",
  "under_review",
  "in_progress",
  "action_taken",
  "resolved",
  "reopened",
  "closed",
  "forwarded",
  "acknowledged",
  "assigned",
] as const;

/** Used before the simplified workflow. Older complaints keep them; staff cannot choose them. */
export const LEGACY_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "forwarded",
  "acknowledged",
  "assigned",
] as const;

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, [en: string, kn: string]> = {
  received: ["Received", "ಸ್ವೀಕರಿಸಲಾಗಿದೆ"],
  under_review: ["Under Review", "ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ"],
  in_progress: ["Action Initiated", "ಕ್ರಮ ಆರಂಭಿಸಲಾಗಿದೆ"],
  action_taken: ["Action Taken", "ಕ್ರಮ ಕೈಗೊಳ್ಳಲಾಗಿದೆ"],
  resolved: ["Resolved", "ಪರಿಹರಿಸಲಾಗಿದೆ"],
  reopened: ["Reopened", "ಮರು ತೆರೆಯಲಾಗಿದೆ"],
  closed: ["Closed", "ಮುಕ್ತಾಯ"],
  forwarded: ["Forwarded", "ರವಾನಿಸಲಾಗಿದೆ"],
  acknowledged: ["Acknowledged", "ಸ್ವೀಕೃತಿ ದೃಢಪಟ್ಟಿದೆ"],
  assigned: ["Officer Assigned", "ಅಧಿಕಾರಿ ನಿಯೋಜನೆ"],
};
