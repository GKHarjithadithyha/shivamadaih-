import type { ComplaintPriority, ComplaintStatus } from "@/types/domain";

/** Copied from app_private.prepare_complaint, which enforces it. A test keeps the two equal. */
export const TRANSITIONS: Record<ComplaintStatus, readonly ComplaintStatus[]> = {
  received: ["under_review"],
  under_review: ["forwarded", "assigned", "in_progress", "resolved", "closed"],
  forwarded: ["acknowledged", "assigned", "in_progress", "resolved", "under_review"],
  acknowledged: ["assigned", "in_progress", "resolved"],
  assigned: ["in_progress", "forwarded", "resolved"],
  in_progress: ["assigned", "forwarded", "resolved"],
  resolved: ["closed", "reopened"],
  closed: ["reopened"],
  reopened: ["under_review", "forwarded", "assigned", "in_progress", "resolved"],
};

export const PRIORITIES: readonly ComplaintPriority[] = ["low", "normal", "high", "urgent"];

/** Next statuses staff can pick now. Closing from review needs the spam or duplicate form. */
export function nextStatuses(complaint: {
  status: string;
  department_id: string | null;
  assigned_to: string | null;
}): ComplaintStatus[] {
  const status = complaint.status as ComplaintStatus;
  return TRANSITIONS[status].filter(
    (next) =>
      !(next === "closed" && status === "under_review") &&
      !(next === "forwarded" && !complaint.department_id) &&
      !(next === "assigned" && !complaint.department_id && !complaint.assigned_to),
  );
}

export function statusLabel(status: string): string {
  const text = status.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
