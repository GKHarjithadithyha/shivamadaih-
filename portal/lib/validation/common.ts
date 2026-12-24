import { z } from "zod";

import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  CONTENT_VISIBILITIES,
  PORTFOLIO_COLLECTIONS,
  STAFF_ROLES,
  SUPPORTED_LOCALES,
} from "@/constants";
import type {
  ComplaintCategory,
  ComplaintStatus,
  ContentVisibility,
  Locale,
  PortfolioCollection,
  StaffRole,
} from "@/types/domain";

export const uuidSchema = z.uuid();

export const localeSchema = z.enum(SUPPORTED_LOCALES as readonly [Locale, ...Locale[]]);

export const nonEmptyTextSchema = z.string().trim().min(1);

export const bilingualTextSchema = z.object({
  en: nonEmptyTextSchema,
  kn: nonEmptyTextSchema,
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const staffRoleSchema = z.enum(STAFF_ROLES as readonly [StaffRole, ...StaffRole[]]);

export const portfolioCollectionSchema = z.enum(
  PORTFOLIO_COLLECTIONS as readonly [PortfolioCollection, ...PortfolioCollection[]],
);

export const contentVisibilitySchema = z.enum(
  CONTENT_VISIBILITIES as readonly [ContentVisibility, ...ContentVisibility[]],
);

export const complaintCategorySchema = z.enum(
  COMPLAINT_CATEGORIES as readonly [ComplaintCategory, ...ComplaintCategory[]],
);

export const complaintStatusSchema = z.enum(
  COMPLAINT_STATUSES as readonly [ComplaintStatus, ...ComplaintStatus[]],
);
