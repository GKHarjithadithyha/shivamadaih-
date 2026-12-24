/**
 * Complaints module boundary.
 * Owns citizen grievance intake, private access verification, status timeline transitions,
 * internal notes isolation, resident feedback/reopening, and sanitized public story preparation.
 */
export const COMPLAINTS_MODULE = {
  name: "complaints",
  description:
    "Public grievance registration, private tracking, routing, and redacted story drafts",
} as const;
