import { COMPLAINT_STATUS_LABELS, LEGACY_COMPLAINT_STATUSES } from "@/constants";
import type { ComplaintPriority, ComplaintStatus } from "@/types/domain";

/** Copied from app_private.prepare_complaint, which enforces it. A test keeps the two equal. */
export const TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  received: ["under_review"],
  under_review: ["forwarded", "assigned", "in_progress", "action_taken", "resolved", "closed"],
  forwarded: [
    "acknowledged",
    "assigned",
    "in_progress",
    "action_taken",
    "resolved",
    "under_review",
  ],
  acknowledged: ["assigned", "in_progress", "action_taken", "resolved"],
  assigned: ["in_progress", "action_taken", "forwarded", "resolved"],
  in_progress: ["assigned", "forwarded", "action_taken", "resolved"],
  action_taken: ["resolved"],
  resolved: ["closed", "reopened"],
  closed: ["reopened"],
  reopened: ["under_review", "forwarded", "assigned", "in_progress", "action_taken", "resolved"],
};

export const PRIORITIES: readonly ComplaintPriority[] = ["low", "normal", "high", "urgent"];

/** Next statuses staff can pick now. Closing from review needs the spam or duplicate form. */
export function nextStatuses(status: ComplaintStatus): ComplaintStatus[] {
  return TRANSITIONS[status].filter(
    (next) =>
      !LEGACY_COMPLAINT_STATUSES.includes(next) &&
      !(next === "closed" && status === "under_review"),
  );
}

export function statusLabel(status: string): string {
  if (status in COMPLAINT_STATUS_LABELS) {
    return COMPLAINT_STATUS_LABELS[status as ComplaintStatus][0];
  }
  const text = status.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
