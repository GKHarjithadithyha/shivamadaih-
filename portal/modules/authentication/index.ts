/**
 * Authentication module boundary.
 * Owns staff sign-in/session lifecycle, role resolution, and resident complaint verification.
 */
export const AUTHENTICATION_MODULE = {
  name: "authentication",
  description:
    "Staff authentication, role assignment checks, and resident case access verification",
} as const;
