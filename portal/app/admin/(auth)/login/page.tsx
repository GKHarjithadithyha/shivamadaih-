import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { Field } from "@/components/admin/fields";
import { PasswordField } from "@/components/admin/password-field";
import { safeAdminPath } from "@/lib/auth/redirect";
import { getStaff } from "@/lib/auth/staff";
import { signIn } from "@/modules/authentication/actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const next = safeAdminPath((await searchParams).next);
  if (await getStaff()) redirect(next);
  return (
    <>
      <h1>Admin sign in</h1>
      <p className="muted">
        For authorised office staff. Your role determines which records you can access.
      </p>
      <ActionForm action={signIn} submitLabel="Sign in">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <PasswordField label="Password" name="password" autoComplete="current-password" />
      </ActionForm>
      <p>
        <Link href="/admin/forgot-password">Forgot your password?</Link>
      </p>
      <p className="muted">Accounts are created by the super admin. There is no public sign-up.</p>
    </>
  );
}
