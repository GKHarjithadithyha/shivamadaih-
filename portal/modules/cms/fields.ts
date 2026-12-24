import { z } from "zod";
import { uuidSchema } from "@/lib/validation/common";
export const optionalText = (max = 20000) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);
export const optionalId = z
  .union([uuidSchema, z.literal("")])
  .nullish()
  .transform((v) => v || null);
export const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .nullish()
  .transform((v) => v || null);
export const sourceUrl = z
  .union([
    z
      .string()
      .trim()
      .max(2048)
      .regex(/^https?:\/\/[^\s/]+\S*$/i)
      .pipe(z.httpUrl()),
    z.literal(""),
  ])
  .nullish()
  .transform((v) => v || null);
export const checked = z
  .literal("on")
  .optional()
  .transform((v) => v === "on");
export const contentFields = {
  id: optionalId,
  title_en: optionalText(200),
  title_kn: optionalText(200),
  description_en: optionalText(),
  description_kn: optionalText(),
};
export function hasTitle(v: { title_en: string | null; title_kn: string | null }) {
  return Boolean(v.title_en || v.title_kn);
}
