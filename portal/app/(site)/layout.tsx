import type { Viewport } from "next";
import {
  Libre_Caslon_Display,
  Michroma,
  Noto_Serif_Kannada,
  Rethink_Sans,
  Source_Sans_3,
} from "next/font/google";
import Script from "next/script";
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

// Only the name in the footer credit: the open font closest to the lettering of the Florix logo.
const creditFont = Michroma({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-credit",
  preload: false,
});

// Only the name in the home hero.
const nameFont = Libre_Caslon_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-name",
  preload: false,
});

// English public pages: section headings, and all other text.
const headingFont = Rethink_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  preload: false,
});
const textFont = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-text",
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
    <SiteHtml
      className={[kannadaSerif, creditFont, nameFont, headingFont, textFont]
        .map((font) => font.variable)
        .join(" ")}
    >
      <Script id="forward-auth-link" strategy="beforeInteractive">
        {FORWARD_AUTH_LINK}
      </Script>
      {children}
    </SiteHtml>
  );
}
