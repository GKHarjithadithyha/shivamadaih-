"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/** Signs in from a link that carries its tokens in the URL fragment: Dashboard recovery emails and staff invitations. */
export default function ConfirmLinkPage() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    // Keep the tokens out of the address bar and the browser history.
    window.history.replaceState(null, "", window.location.pathname);
    const type = fragment.get("type");
    createSupabaseBrowserClient()
      .auth.setSession({
        access_token: fragment.get("access_token") ?? "",
        refresh_token: fragment.get("refresh_token") ?? "",
      })
      .then(({ error }) => {
        if (error) return setFailed(true);
        window.location.replace(
          type === "recovery" || type === "invite" ? "/admin/reset-password" : "/admin/dashboard",
        );
      });
  }, []);

  if (!failed) return <p role="status">Checking your link…</p>;
  return (
    <>
      <h1>Link not valid</h1>
      <p className="alert alert-error" role="alert">
        That link has expired or was already used.
      </p>
      <p>
        <Link href="/admin/forgot-password">Request a new link</Link>
      </p>
    </>
  );
}
