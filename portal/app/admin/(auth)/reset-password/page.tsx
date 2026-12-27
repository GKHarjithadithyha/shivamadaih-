import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { NewPasswordFields } from "@/components/admin/new-password-fields";
import { getAuthenticatedUser, hasPasswordSession } from "@/lib/auth/session";
import { signOut, updatePassword } from "@/modules/authentication/actions";

export const metadata: Metadata = { title: "Create your password" };

/** First-time setup after an invitation, and the last step of password recovery. */
export default async function ResetPasswordPage() {
  const [user, hasPassword] = await Promise.all([getAuthenticatedUser(), hasPasswordSession()]);
  const email = user?.email ?? "";
  return (
    <>
      <h1>{hasPassword ? "Change your password" : "Create your password"}</h1>
      <p className="muted">
        For <strong className="account-email">{email}</strong>. You sign in with this email address
        and password from now on.
      </p>
      <ActionForm action={updatePassword} submitLabel="Save password">
        {/* Lets a password manager save the password under the right account. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <NewPasswordFields />
      </ActionForm>
      {!hasPassword && (
        <form action={signOut}>
          <p className="muted">
            Already have a password?{" "}
            <button type="submit" className="link-button">
              Sign in instead
            </button>
          </p>
        </form>
      )}
    </>
  );
}
