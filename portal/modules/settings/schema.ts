import { z } from "zod";

import { localeSchema, uuidSchema } from "@/lib/validation/common";

export const SOCIAL_NETWORKS = ["facebook", "instagram", "x", "youtube", "whatsapp"] as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => value || null);
const mediaId = z.union([z.literal("").transform(() => null), uuidSchema]);
const blankOr = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal("").transform(() => null), schema]);
const checkbox = z
  .literal("on")
  .nullish()
  .transform((value) => value === "on");

export const siteSettingsSchema = z.object({
  website_name_en: text(150),
  website_name_kn: text(150),
  logo_media_id: mediaId,
  footer_logo_media_id: mediaId,
  office_address_en: text(500),
  office_address_kn: text(500),
  office_timings_en: text(300),
  office_timings_kn: text(300),
  contact_phone: blankOr(
    z
      .string()
      .trim()
      .regex(/^\+?[\d\s-]{6,20}$/, "Enter a valid phone number."),
  ),
  contact_email: blankOr(z.email("Enter a valid contact email.")),
  default_language: localeSchema,
});

// Only https links: they are printed as links on the public website.
export const socialLinkSchema = blankOr(
  z
    .url({ protocol: /^https$/, error: "Social links must be full https:// addresses." })
    .max(300, "A social link is too long."),
);

export const heroSchema = z.object({
  heading_en: text(200),
  heading_kn: text(200),
  description_en: text(1000),
  description_kn: text(1000),
  media_id: mediaId,
  primary_cta_label_en: text(60),
  primary_cta_label_kn: text(60),
  secondary_cta_label_en: text(60),
  secondary_cta_label_kn: text(60),
  is_active: checkbox,
});

export const aboutSchema = z.object({
  biography_en: text(20_000),
  biography_kn: text(20_000),
  service_journey_en: text(20_000),
  service_journey_kn: text(20_000),
  vision_en: text(20_000),
  vision_kn: text(20_000),
  personal_media_id: mediaId,
  son_media_id: mediaId,
  is_active: checkbox,
});

export const departmentSchema = z.object({
  name_en: z.string().trim().min(1, "Enter the department name in English.").max(150),
  name_kn: text(150),
  office_contact: text(100),
  email: blankOr(z.email("Enter a valid department email.")),
  jurisdiction: text(300),
  is_active: checkbox,
});
