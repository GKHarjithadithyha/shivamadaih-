"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { locate } from "@/modules/site/pages";

/** The address decides the language, so the language switch changes `lang` without a reload. */
export function SiteHtml({ className, children }: { className: string; children: ReactNode }) {
  return (
    // data-scroll-behavior: Next.js turns smooth scrolling off while it opens another page.
    <html
      lang={locate(usePathname()).kn ? "kn" : "en"}
      className={className}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
