"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";

import type { ActionResult } from "@/types/action";

import { Dialog } from "./dialog";
import { useToast } from "./toast";

/**
 * A form for a server action: pending state, error message, toast and optional confirmation.
 * Typed values stay in place when the action fails.
 */
export function ActionForm({
  action,
  submitLabel,
  children,
  confirm,
  danger = false,
  secondary = false,
  resetOnSuccess = false,
  className = "form",
}: {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  children?: ReactNode;
  confirm?: { title: string; body: string };
  danger?: boolean;
  secondary?: boolean;
  resetOnSuccess?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const notify = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  function run() {
    if (formRef.current?.querySelector(".image-field progress")) {
      setAsking(false);
      return setError("Wait until the image has finished uploading.");
    }
    const data = new FormData(formRef.current!);
    setError("");
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action(data);
      } catch (cause) {
        // A redirect from the action also arrives here and must reach the router.
        if (cause instanceof Error && "digest" in cause) throw cause;
        result = { ok: false, error: "No connection. Check your internet and try again." };
      }
      setAsking(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.message) notify(result.message);
      if (resetOnSuccess) formRef.current?.reset();
      if (result.redirectTo) router.push(result.redirectTo);
    });
  }

  const buttonClass = `button ${danger ? "button-danger" : secondary ? "button-secondary" : ""}`;
  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm) setAsking(true);
        else run();
      }}
    >
      {children}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <div>
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Please wait…" : submitLabel}
        </button>
      </div>
      {confirm && (
        <Dialog open={asking} title={confirm.title} onClose={() => setAsking(false)}>
          <p>{confirm.body}</p>
          <div className="actions">
            <button type="button" className={buttonClass} disabled={pending} onClick={run}>
              {pending ? "Please wait…" : submitLabel}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={pending}
              onClick={() => setAsking(false)}
            >
              Cancel
            </button>
          </div>
        </Dialog>
      )}
    </form>
  );
}
