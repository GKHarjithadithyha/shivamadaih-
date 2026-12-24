import { sourceUrl, optionalText as nullableText } from "./fields";
import { z } from "zod";

import { contentVisibilitySchema, uuidSchema } from "@/lib/validation/common";

import { isSectionKey, SECTIONS, type SectionKey } from "./sections";

const optionalText = (max: number, name: string) =>
  z
    .string()
    .trim()
    .max(max, `${name} is too long (maximum ${max} characters).`)
    .transform((value) => value || null);

export const postInputSchema = z
  .object({
    id: uuidSchema.nullable(),
    section: z.custom<SectionKey>((value) => typeof value === "string" && isSectionKey(value)),
    projectStatus: z
      .enum(["proposed", "approved", "upcoming", "in_progress", "completed"])
      .nullable(),
    locationEn: nullableText(300),
    locationKn: nullableText(300),
    eventDate: z.iso.date().nullable().default(null),
    startDate: z.iso.date().nullable().default(null),
    completionDate: z.iso.date().nullable().default(null),
    budget: z.number().nonnegative().lt(1e12).multipleOf(0.01).nullable().default(null),
    sourceUrl,
    titleEn: optionalText(200, "The English title"),
    titleKn: optionalText(200, "The Kannada title"),
    descriptionEn: optionalText(20_000, "The English description"),
    descriptionKn: optionalText(20_000, "The Kannada description"),
    publicationStatus: contentVisibilitySchema,
    isFeatured: z.boolean(),
    mediaIds: z
      .array(uuidSchema)
      .max(50, "Use at most 50 photographs.")
      .refine((ids) => new Set(ids).size === ids.length, "A photograph was added twice."),
    coverId: uuidSchema.nullable(),
    tagIds: z.array(uuidSchema).max(30),
    expectedUpdatedAt: z.string().max(40).nullable(),
    /** Set only when completing a project: publish it now, or keep a completed draft. */
    completePublish: z.boolean().nullable(),
  })
  .refine((post) => post.titleEn || post.titleKn, "Enter a title in English or Kannada.")
  .refine(
    (post) => !post.coverId || post.mediaIds.includes(post.coverId),
    "The cover must be one of the photographs.",
  )
  .refine((post) => {
    const allowed: readonly string[] = SECTIONS[post.section].projectStatuses;
    return post.projectStatus ? allowed.includes(post.projectStatus) : allowed.length === 0;
  }, "Choose a valid project status.")
  .refine(
    (post) =>
      post.completePublish === null || (post.id !== null && post.section === "upcoming-projects"),
    "Only a saved upcoming project can be completed.",
  );

export type PostInput = z.input<typeof postInputSchema>;
