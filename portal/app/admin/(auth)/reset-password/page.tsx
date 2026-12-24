import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { PasswordField } from "@/components/admin/password-field";
import { updatePassword } from "@/modules/authentication/actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1>Set a password</h1>
      <p className="muted">Use at least 12 characters.</p>
      <ActionForm action={updatePassword} submitLabel="Save password">
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          hint="At least 12 characters."
        />
        <PasswordField label="Repeat the password" name="confirm" autoComplete="new-password" />
      </ActionForm>
    </>
  );
}
