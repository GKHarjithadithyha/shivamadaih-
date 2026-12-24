import { ZodError } from "zod";

import { ConfigurationError, zodErrorToDetails } from "@/lib/utils/errors";
import { parsePublicEnv, type PublicEnv, rawPublicEnvSchema } from "@/lib/validation/env";

function readLiteralPublicEnvInput(): Record<string, string | undefined> {
  // Next.js statically inlines literal process.env.NEXT_PUBLIC_* references into client bundles.
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function getPublicEnv(): PublicEnv {
  try {
    return parsePublicEnv(readLiteralPublicEnvInput());
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ConfigurationError(
        "Public Supabase environment variables are missing or invalid",
        zodErrorToDetails(error),
        error,
      );
    }
    throw error;
  }
}

export function tryGetPublicEnv(): PublicEnv | null {
  const result = rawPublicEnvSchema.safeParse(readLiteralPublicEnvInput());
  if (!result.success) {
    return null;
  }

  return parsePublicEnv(readLiteralPublicEnvInput());
}
