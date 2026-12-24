/**
 * Audit module boundary.
 * Owns immutable actor/timestamp logging for complaint status changes and content publications.
 */
export const AUDIT_MODULE = {
  name: "audit",
  description: "Audit trail recording staff actor and timestamp for status and publication changes",
} as const;
