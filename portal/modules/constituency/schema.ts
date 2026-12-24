import { z } from "zod";
import { optionalId, optionalText, checked } from "../cms/fields";
const text = optionalText();
export const profileSchema = z.object({
  name_en: text,
  name_kn: text,
  overview_en: text,
  overview_kn: text,
  villages_wards_en: text,
  villages_wards_kn: text,
  institutions_en: text,
  institutions_kn: text,
  infrastructure_en: text,
  infrastructure_kn: text,
  is_public: checked,
});
const required = z.string().trim().min(1).max(1000);
export const statSchema = z.object({
  id: optionalId,
  label_en: required,
  label_kn: optionalText(1000),
  value: required,
  source: required,
  verified_on: z.iso.date(),
  display_order: z.coerce.number().int().nonnegative().max(2147483647).default(0),
  is_public: checked,
});
