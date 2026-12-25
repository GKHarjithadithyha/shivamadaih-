import { ExternalLink, Landmark, LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { NAVIGATION, ROLE_LABELS } from "@/components/admin/navigation";
import { Sidebar } from "@/components/admin/sidebar";
import { hasPermission } from "@/lib/auth/permissions";
import { requireStaffPage } from "@/lib/auth/staff";
import { signOut } from "@/modules/authentication/actions";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const staff = await requireStaffPage();
  const items = NAVIGATION.filter((item) => hasPermission(staff.roles, item.permission)).map(
    ({ href, label, icon, group }) => ({ href, label, icon, group }),
  );
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="office-top">
        <Link className="office-brand" href="/admin/dashboard">
          <Landmark aria-hidden /> Office portal
        </Link>
        <div className="top-actions">
          <span className="role-chip" title={staff.name}>
            {staff.roles.map((role) => ROLE_LABELS[role]).join(", ")}
          </span>
          <Link href={process.env.PUBLIC_SITE_URL || "/"} target="_blank">
            <ExternalLink size={16} aria-hidden /> View public site
          </Link>
          <form action={signOut}>
            <button type="submit" className="link-button">
              <LogOut size={16} aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </header>
      <div className="panel">
        <Sidebar items={items} />
        <main id="content" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
