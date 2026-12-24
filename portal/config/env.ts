import "server-only";

import { ZodError } from "zod";

import { ConfigurationError, zodErrorToDetails } from "@/lib/utils/errors";
import {
  extractSupabaseProjectRefFromUrl,
  parseSupabaseAdminEnv,
  rawServerEnvSchema,
  type SupabaseAdminEnv,
} from "@/lib/validation/env";

function wrapConfigError(message: string, error: unknown): never {
  if (error instanceof ZodError) {
    throw new ConfigurationError(message, zodErrorToDetails(error), error);
  }
  throw error;
}

/** Reads APP_URL alone, so the hosting platform never needs DATABASE_URL. */
export function getAppUrl(): string {
  try {
    return rawServerEnvSchema.shape.APP_URL.parse(process.env.APP_URL);
  } catch (error) {
    wrapConfigError("APP_URL is missing or invalid", error);
  }
}

export function getSupabaseAdminEnv(): SupabaseAdminEnv {
  try {
    return parseSupabaseAdminEnv(process.env);
  } catch (error) {
    wrapConfigError("Supabase admin environment variables are missing or invalid", error);
  }
}

export interface EnvironmentDiagnostics {
  nodeEnv: string;
  isConfigured: boolean;
  hasSupabaseUrl: boolean;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  hasProjectRef: boolean;
  hasDatabaseUrl: boolean;
  hasAppUrl: boolean;
  projectRefFromUrl: string | null;
  usedLegacyPublishableKey: boolean;
  usedLegacySecretKey: boolean;
  missingFields: string[];
}

export function getEnvironmentDiagnostics(): EnvironmentDiagnostics {
  const parsed = rawServerEnvSchema.safeParse(process.env);
  const missingFields = parsed.success
    ? []
    : parsed.error.issues.map((issue) => issue.path.join(".")).filter(Boolean);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const hasPublishable = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim());
  const hasLegacyAnon = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  const hasSecret = Boolean(process.env.SUPABASE_SECRET_KEY?.trim());
  const hasLegacyServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());

  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    isConfigured: parsed.success,
    hasSupabaseUrl: Boolean(url),
    hasPublishableKey: hasPublishable || hasLegacyAnon,
    hasSecretKey: hasSecret || hasLegacyServiceRole,
    hasProjectRef: Boolean(process.env.SUPABASE_PROJECT_REF?.trim()),
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL?.trim()),
    hasAppUrl: Boolean(process.env.APP_URL?.trim()),
    projectRefFromUrl: url ? extractSupabaseProjectRefFromUrl(url) : null,
    usedLegacyPublishableKey: !hasPublishable && hasLegacyAnon,
    usedLegacySecretKey: !hasSecret && hasLegacyServiceRole,
    missingFields,
  };
}
