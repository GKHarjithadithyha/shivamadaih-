import { z } from "zod";
import { contentFields, hasTitle, optionalId, optionalText, sourceUrl } from "../cms/fields";
export const newsSchema = z
  .object({
    ...contentFields,
    category: z.enum([
      "newspaper",
      "press_release",
      "announcement",
      "interview",
      "video",
      "social_media",
    ]),
    news_date: z.iso.date(),
    source_name: optionalText(300),
    source_url: sourceUrl,
    cover_image_id: optionalId,
  })
  .refine(hasTitle, "Enter a title in English or Kannada.");
