import { z } from "zod";
import { postInputSchema } from "../cms/schema";
const {
  id,
  titleEn,
  titleKn,
  descriptionEn,
  descriptionKn,
  publicationStatus,
  mediaIds,
  coverId,
  expectedUpdatedAt,
} = postInputSchema.shape;
export const albumInputSchema = z
  .object({
    id,
    titleEn,
    titleKn,
    descriptionEn,
    descriptionKn,
    publicationStatus,
    mediaIds,
    coverId,
    expectedUpdatedAt,
    eventDate: z.iso.date().nullable(),
  })
  .refine((v) => v.titleEn || v.titleKn, "Enter a title in English or Kannada.")
  .refine((v) => !v.coverId || v.mediaIds.includes(v.coverId), "Choose a cover from the album.");
export type AlbumInput = z.input<typeof albumInputSchema>;
