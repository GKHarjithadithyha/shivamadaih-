import { z } from "zod";

const PLACEHOLDER_PATTERNS = [
  /^your[-_]/i,
  /your[-_](project|key|url|secret|password|anon|service)/i,
  /<[^>]+>/,
  /\b(changeme|replace[-_]?me|placeholder|example\.supabase\.co)\b/i,
  /^x{4,}$/i,
];

export function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === "string" && value.trim() === "") {
    return undefined;
  }
  return value;
};

const nonPlaceholderTrimmedString = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .min(1)
    .refine((value) => !isPlaceholderValue(value), {
      message: "Value appears to be an unconfigured placeholder",
    })
    .optional(),
);

const httpUrlSchema = z.preprocess(
  emptyToUndefined,
  z
    .url({ message: "Must be a valid URL" })
    .refine((value) => value.startsWith("http://") || value.startsWith("https://"), {
      message: "URL must begin with http:// or https://",
    })
    .refine((value) => !isPlaceholderValue(value), {
      message: "URL appears to be an unconfigured placeholder",
    }),
);

const postgresUrlSchema = z.preprocess(
  emptyToUndefined,
  z
    .url({ message: "Must be a valid PostgreSQL connection URL" })
    .refine((value) => value.startsWith("postgres://") || value.startsWith("postgresql://"), {
      message: "DATABASE_URL must begin with postgres:// or postgresql://",
    })
    .refine((value) => !isPlaceholderValue(value), {
      message: "DATABASE_URL appears to be an unconfigured placeholder",
    }),
);

const projectRefSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .regex(/^[a-z0-9]{20}$/, {
      message: "SUPABASE_PROJECT_REF must be a 20-character lowercase alphanumeric project ref",
    })
    .optional(),
);

export const rawPublicEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: httpUrlSchema,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: nonPlaceholderTrimmedString,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: nonPlaceholderTrimmedString,
  })
  .superRefine((env, ctx) => {
    if (!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
        message:
          "Missing Supabase client key: set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)",
      });
    }
  });

export const rawSupabaseAdminEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: httpUrlSchema,
    SUPABASE_SECRET_KEY: nonPlaceholderTrimmedString,
    SUPABASE_SERVICE_ROLE_KEY: nonPlaceholderTrimmedString,
  })
  .superRefine((env, ctx) => {
    if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["SUPABASE_SECRET_KEY"],
        message:
          "Missing Supabase admin key: set SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)",
      });
    }
  });

export const rawServerEnvSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: httpUrlSchema,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: nonPlaceholderTrimmedString,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: nonPlaceholderTrimmedString,
    SUPABASE_SECRET_KEY: nonPlaceholderTrimmedString,
    SUPABASE_SERVICE_ROLE_KEY: nonPlaceholderTrimmedString,
    SUPABASE_PROJECT_REF: projectRefSchema,
    DATABASE_URL: postgresUrlSchema,
    APP_URL: httpUrlSchema,
    NODE_ENV: z.preprocess(
      emptyToUndefined,
      z.enum(["development", "test", "production"]).default("development"),
    ),
  })
  .superRefine((env, ctx) => {
    if (!env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
        message:
          "Missing Supabase client key: set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)",
      });
    }
    if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["SUPABASE_SECRET_KEY"],
        message:
          "Missing Supabase admin key: set SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)",
      });
    }
  });

export interface PublicEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
  usedLegacyPublishableKey: boolean;
}

export interface SupabaseAdminEnv {
  supabaseUrl: string;
  supabaseSecretKey: string;
  usedLegacySecretKey: boolean;
}

export interface ServerEnv extends PublicEnv, SupabaseAdminEnv {
  supabaseProjectRef?: string;
  databaseUrl: string;
  appUrl: string;
  nodeEnv: "development" | "test" | "production";
}

export function extractSupabaseProjectRefFromUrl(supabaseUrl: string): string | null {
  try {
    const host = new URL(supabaseUrl).hostname;
    const match = host.match(/^([a-z0-9]{20})\.supabase\.(?:co|in)$/i);
    return match?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export function extractSupabaseProjectRefFromDatabaseUrl(databaseUrl: string): string | null {
  try {
    const parsed = new URL(databaseUrl);
    const directMatch = parsed.hostname.match(/^db\.([a-z0-9]{20})\.supabase\.(?:co|in)$/i);
    if (directMatch?.[1]) {
      return directMatch[1].toLowerCase();
    }
    const poolerUserMatch = decodeURIComponent(parsed.username).match(
      /^postgres\.([a-z0-9]{20})$/i,
    );
    return poolerUserMatch?.[1]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export function extractSupabaseProjectRefFromJwt(token: string): string | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      ref?: unknown;
    };
    return typeof decoded.ref === "string" ? decoded.ref.toLowerCase() : null;
  } catch {
    return null;
  }
}

export interface ProjectRefConsistencyResult {
  consistent: boolean;
  detectedRefs: Record<string, string | null>;
  mismatches: string[];
}

export function checkProjectRefConsistency(
  input: Record<string, unknown>,
  expectedRef?: string,
): ProjectRefConsistencyResult {
  const getStr = (key: string): string | undefined =>
    typeof input[key] === "string" && input[key].trim() !== "" ? input[key].trim() : undefined;

  const url = getStr("NEXT_PUBLIC_SUPABASE_URL");
  const dbUrl = getStr("DATABASE_URL");
  const explicitRef = getStr("SUPABASE_PROJECT_REF");
  const anonKey = getStr("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceRoleKey = getStr("SUPABASE_SERVICE_ROLE_KEY");

  const detectedRefs: Record<string, string | null> = {
    NEXT_PUBLIC_SUPABASE_URL: url ? extractSupabaseProjectRefFromUrl(url) : null,
    DATABASE_URL: dbUrl ? extractSupabaseProjectRefFromDatabaseUrl(dbUrl) : null,
    SUPABASE_PROJECT_REF: explicitRef ? explicitRef.toLowerCase() : null,
  };

  if (anonKey) {
    const ref = extractSupabaseProjectRefFromJwt(anonKey);
    if (ref) detectedRefs.NEXT_PUBLIC_SUPABASE_ANON_KEY = ref;
  }
  if (serviceRoleKey) {
    const ref = extractSupabaseProjectRefFromJwt(serviceRoleKey);
    if (ref) detectedRefs.SUPABASE_SERVICE_ROLE_KEY = ref;
  }

  const nonNullRefs = Object.entries(detectedRefs).filter(
    (entry): entry is [string, string] => entry[1] !== null,
  );

  const baseline = expectedRef?.toLowerCase() ?? nonNullRefs[0]?.[1] ?? null;
  const mismatches: string[] = [];

  if (baseline) {
    for (const [source, ref] of nonNullRefs) {
      if (ref !== baseline) {
        mismatches.push(`${source} (${ref}) does not match expected project ref (${baseline})`);
      }
    }
  }

  return {
    consistent: mismatches.length === 0 && nonNullRefs.length > 0,
    detectedRefs,
    mismatches,
  };
}

export function parsePublicEnv(input: Record<string, unknown>): PublicEnv {
  const parsed = rawPublicEnvSchema.parse(input);
  const publishableKey =
    parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return {
    supabaseUrl: parsed.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: publishableKey,
    usedLegacyPublishableKey:
      !parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && Boolean(parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
}

export function parseSupabaseAdminEnv(input: Record<string, unknown>): SupabaseAdminEnv {
  const parsed = rawSupabaseAdminEnvSchema.parse(input);
  const secretKey = parsed.SUPABASE_SECRET_KEY ?? parsed.SUPABASE_SERVICE_ROLE_KEY!;

  return {
    supabaseUrl: parsed.NEXT_PUBLIC_SUPABASE_URL,
    supabaseSecretKey: secretKey,
    usedLegacySecretKey: !parsed.SUPABASE_SECRET_KEY && Boolean(parsed.SUPABASE_SERVICE_ROLE_KEY),
  };
}

export function parseServerEnv(input: Record<string, unknown>): ServerEnv {
  const parsed = rawServerEnvSchema.parse(input);
  const publishableKey =
    parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const secretKey = parsed.SUPABASE_SECRET_KEY ?? parsed.SUPABASE_SERVICE_ROLE_KEY!;

  return {
    supabaseUrl: parsed.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: publishableKey,
    usedLegacyPublishableKey:
      !parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && Boolean(parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    supabaseSecretKey: secretKey,
    usedLegacySecretKey: !parsed.SUPABASE_SECRET_KEY && Boolean(parsed.SUPABASE_SERVICE_ROLE_KEY),
    supabaseProjectRef: parsed.SUPABASE_PROJECT_REF,
    databaseUrl: parsed.DATABASE_URL,
    appUrl: parsed.APP_URL,
    nodeEnv: parsed.NODE_ENV,
  };
}
