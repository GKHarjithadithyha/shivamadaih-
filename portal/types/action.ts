/** What every admin server action returns to its form. */
export type ActionResult =
  { ok: true; message?: string; redirectTo?: string } | { ok: false; error: string };
