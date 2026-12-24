import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/admin/toast";

import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s | Administration" },
  robots: { index: false, follow: false },
};

/** A root layout of its own, so admin.css and the public site's stylesheet never load together. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
