import type { Locale } from "@/types/domain";

export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "kn"] as const;

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  kn: "ಕನ್ನಡ",
};
