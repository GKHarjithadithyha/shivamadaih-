import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Target of the password recovery email. Accepts both Supabase link formats. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  if (!code && !tokenHash) {
    // Implicit-flow links (Dashboard recovery, staff invitations) carry tokens in the URL
    // fragment, which the browser keeps across this redirect.
    return NextResponse.redirect(new URL("/admin/confirm", request.url));
  }
  const supabase = await createSupabaseServerClient();

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash! });
  if (error) console.warn("[Auth callback]", error.status, error.code);

  return NextResponse.redirect(
    new URL(error ? "/admin/forgot-password?expired=1" : "/admin/reset-password", request.url),
  );
}
