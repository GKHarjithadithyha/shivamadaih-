import { z } from "zod";
import { uuidSchema } from "@/lib/validation/common";
export const reviewSchema = z.object({
  id: uuidSchema,
  category: z
    .enum([
      "development_work",
      "function_inauguration",
      "public_meeting",
      "portrait",
      "document",
      "general",
      "",
    ])
    .transform((v) => v || null),
  approval_status: z.enum(["pending", "approved", "rejected"]),
});
