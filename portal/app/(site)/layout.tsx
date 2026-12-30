import type { Viewport } from "next";
import { Noto_Serif_Kannada } from "next/font/google";
import type { ReactNode } from "react";

import "@/components/site/style.css";
import "@/components/site/prd.css";
import "@/components/site/home.css";
import "@/components/site/nav.css";

import { SiteHtml } from "@/components/site/site-html";

// Serif for headings, mainly Kannada ones; 900 is the home hero name. Fetched only where used.
const kannadaSerif = Noto_Serif_Kannada({
  subsets: ["kannada"],
  weight: ["700", "900"],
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
// email sent from the Dashboard) to the Site URL. Hands the tokens or code to the admin handlers.
// Browsers keep the URL fragment when "/" redirects to /kn, and next.config.mjs does not redirect
// an address with a code.
const FORWARD_AUTH_LINK = `(function(){var l=location,h=new URLSearchParams(l.hash.slice(1)),c=l.pathname==="/"&&new URLSearchParams(l.search).get("code");if(h.has("access_token")||h.has("error_code"))l.replace("/admin/confirm"+l.hash);else if(c)l.replace("/admin/auth/callback?code="+encodeURIComponent(c))})()`;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <SiteHtml className={kannadaSerif.variable}>
      <script dangerouslySetInnerHTML={{ __html: FORWARD_AUTH_LINK }} />
      {children}
    </SiteHtml>
  );
}
