import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/admin/toast";

import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s | Administration" },
  robots: { index: false, follow: false },
};

// Supabase sends an auth link whose redirect is not on the allow list to the Site URL, and that
// address ends on the sign-in page or the panel. Hands the tokens or code to the handlers, so an
// invitation is never ignored in favour of a session already open in this browser.
const FORWARD_AUTH_LINK = `(function(){var l=location,h=new URLSearchParams(l.hash.slice(1)),c=l.pathname==="/admin/login"&&new URLSearchParams(l.search).get("code");if(l.pathname!=="/admin/confirm"&&(h.has("access_token")||h.has("error_code")))l.replace("/admin/confirm"+l.hash);else if(c)l.replace("/admin/auth/callback?code="+encodeURIComponent(c))})()`;

/** A root layout of its own, so admin.css and the public site's stylesheet never load together. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: FORWARD_AUTH_LINK }} />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
