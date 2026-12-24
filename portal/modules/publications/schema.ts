import { z } from "zod";
import {
  contentFields,
  hasTitle,
  optionalId,
  optionalText,
  optionalDate,
  checked,
} from "../cms/fields";
export const publicationSchema = z
  .object({
    ...contentFields,
    language: z.enum(["kn", "en"]),
    author_en: optionalText(300),
    author_kn: optionalText(300),
    published_on: optionalDate,
    cover_media_id: optionalId,
    allow_download: checked,
  })
  .refine(hasTitle, "Enter a title in English or Kannada.");
