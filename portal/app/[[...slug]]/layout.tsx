import type { Viewport } from "next";
import type { ReactNode } from "react";

import "@/components/site/style.css";
import "@/components/site/prd.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function SiteLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  return (
    // The language switch changes `lang` in the browser without reloading the page.
    <html lang={slug?.[0] === "kn" ? "kn" : "en"} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
