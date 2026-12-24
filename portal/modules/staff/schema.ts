import { z } from "zod";
import { STAFF_ROLES } from "@/constants";
import { uuidSchema } from "@/lib/validation/common";
const role = z.enum(STAFF_ROLES);
export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  full_name: z.string().trim().min(1).max(200),
  role,
});
export const rolesSchema = z.object({
  id: uuidSchema,
  role: z.array(role).min(1, "Select at least one role.").max(3),
});
export const activeSchema = z.object({
  id: uuidSchema,
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});
