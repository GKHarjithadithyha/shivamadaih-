import type { Metadata } from "next";
import Link from "next/link";

import { getStaff } from "@/lib/auth/staff";
import { signOut } from "@/modules/authentication/actions";

export const metadata: Metadata = { title: "Access denied" };

export default async function UnauthorisedPage() {
  const staff = await getStaff();
  return (
    <>
      <h1>Access denied</h1>
      <p>
        {staff
          ? "Your role does not include this page. Ask the super admin if you need it."
          : "This account has no active staff role. Ask the super admin to give you access."}
      </p>
      <div className="actions">
        {staff && (
          <Link className="button" href="/admin/dashboard">
            Back to dashboard
          </Link>
        )}
        <form action={signOut}>
          <button type="submit" className="button button-secondary">
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
