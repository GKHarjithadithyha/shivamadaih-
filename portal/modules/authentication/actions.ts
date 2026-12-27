"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getAppUrl } from "@/config/env";
import { safeAdminPath } from "@/lib/auth/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runAction } from "@/lib/utils/action";
import type { ActionResult } from "@/types/action";

const emailSchema = z.email("Enter a valid email address.").trim();

export async function signIn(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const email = emailSchema.parse(form.get("email"));
    const password = z.string().min(1, "Enter your password.").parse(form.get("password"));
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Status and provider code only: never the email or password.
      console.warn("[Sign-in]", error.status, error.code ?? error.name);
      return {
        ok: false,
        error:
          error.status === 429
            ? "Too many attempts. Wait a few minutes and try again."
            : error.status === 400
              ? "The email or password is incorrect."
              : "Sign-in is unavailable. Try again shortly.",
      };
    }
    redirect(safeAdminPath(form.get("next")));
  });
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/admin/login");
}

export async function requestPasswordReset(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const email = emailSchema.parse(form.get("email"));
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/admin/auth/callback", getAppUrl()).toString(),
    });
    if (error?.status === 429) {
      return { ok: false, error: "Too many requests. Wait a few minutes and try again." };
    }
    if (error) console.error("[Password reset]", error.code);
    // Same answer whether or not the account exists.
    return { ok: true, message: "If this address has an account, a reset link is on its way." };
  });
}

export async function updatePassword(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const password = z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(72, "Use at most 72 characters.")
      .parse(form.get("password"));
    if (password !== form.get("confirm"))
      return { ok: false, error: "The passwords do not match." };
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) {
      return {
        ok: false,
        error:
          error.code === "same_password"
            ? "Choose a password you have not used before."
            : error.code === "weak_password"
              ? "This password is too weak."
              : "Your link has expired. Request a new one from the sign-in page.",
      };
    }
    // A session opened by an emailed link does not open the panel, so start one with the password.
    const signedIn = await supabase.auth.signInWithPassword({
      email: data.user.email ?? "",
      password,
    });
    if (signedIn.error) {
      console.warn("[Password setup]", signedIn.error.status, signedIn.error.code);
      await supabase.auth.signOut({ scope: "local" });
      return {
        ok: true,
        message: "Password saved. Sign in with your new password.",
        redirectTo: "/admin/login",
      };
    }
    await supabase.auth.signOut({ scope: "others" });
    return { ok: true, message: "Password saved.", redirectTo: "/admin/dashboard" };
  });
}
