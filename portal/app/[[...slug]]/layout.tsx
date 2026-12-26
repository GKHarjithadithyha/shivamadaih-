import type { Viewport } from "next";
import { Noto_Serif_Kannada } from "next/font/google";
import type { ReactNode } from "react";

import "@/components/site/style.css";
import "@/components/site/prd.css";

// Serif for the Kannada name in the phone header; fetched only where it is used.
const kannadaSerif = Noto_Serif_Kannada({
  subsets: ["kannada"],
  weight: "700",
  variable: "--font-kn-serif",
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

// Supabase sends an auth link whose redirect is not on the allow list (for example a recovery
// email sent from the Dashboard) to the Site URL. Runs before the language redirect can drop
// the URL fragment, and hands the tokens or code to the admin handlers.
const FORWARD_AUTH_LINK = `(function(){var l=location,h=new URLSearchParams(l.hash.slice(1)),c=l.pathname==="/"&&new URLSearchParams(l.search).get("code");if(h.has("access_token")||h.has("error_code"))l.replace("/admin/confirm"+l.hash);else if(c)l.replace("/admin/auth/callback?code="+encodeURIComponent(c))})()`;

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
    <html
      lang={slug?.[0] === "kn" ? "kn" : "en"}
      className={kannadaSerif.variable}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: FORWARD_AUTH_LINK }} />
        {children}
      </body>
    </html>
  );
}
