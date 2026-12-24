import type { Metadata } from "next";
import Link from "next/link";

import { ActionForm } from "@/components/admin/action-form";
import { Field } from "@/components/admin/fields";
import { requestPasswordReset } from "@/modules/authentication/actions";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<"/admin/forgot-password">) {
  const { expired } = await searchParams;
  return (
    <>
      <h1>Reset your password</h1>
      <p className="muted">Enter your office email to request a reset link.</p>
      {expired && (
        <p className="alert alert-error" role="alert">
          That link has expired or was already used. Request a new one, and open it in this browser.
        </p>
      )}
      <ActionForm action={requestPasswordReset} submitLabel="Send reset link" resetOnSuccess>
        <Field label="Email" name="email" type="email" autoComplete="username" required />
      </ActionForm>
      <p>
        <Link href="/admin/login">Back to sign in</Link>
      </p>
    </>
  );
}
