import { ArrowLeft, Landmark } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="access">
      <div className="login-panel">
        <p className="office-brand">
          <Landmark aria-hidden /> R. Shivamadaiah
        </p>
        <div>
          <p className="office-label">Office portal</p>
          {children}
        </div>
        <p className="access-foot">
          <Link href={process.env.PUBLIC_SITE_URL || "/"}>
            <ArrowLeft size={17} aria-hidden /> Public website
          </Link>
        </p>
      </div>
    </main>
  );
}
