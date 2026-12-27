"use client";

import { useState } from "react";

import { PasswordField } from "./password-field";

/** A new password and its confirmation, checked when the person leaves each field. */
export function NewPasswordFields() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [left, setLeft] = useState({ password: false, confirm: false });
  return (
    <>
      <PasswordField
        label="Create password"
        name="password"
        autoComplete="new-password"
        hint="At least 12 characters."
        minLength={12}
        maxLength={72}
        onChange={(event) => setPassword(event.target.value)}
        onBlur={() => setLeft((fields) => ({ ...fields, password: true }))}
        error={
          left.password && password && password.length < 12
            ? "Use at least 12 characters."
            : undefined
        }
      />
      <PasswordField
        label="Confirm password"
        name="confirm"
        autoComplete="new-password"
        maxLength={72}
        onChange={(event) => setConfirm(event.target.value)}
        onBlur={() => setLeft((fields) => ({ ...fields, confirm: true }))}
        error={
          left.confirm && confirm && confirm !== password
            ? "The passwords do not match."
            : undefined
        }
      />
    </>
  );
}
