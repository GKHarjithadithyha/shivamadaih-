import "server-only";

import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

import type { ActionResult } from "@/types/action";

import { AppError } from "./errors";

/** Runs a server action body and turns any failure into a message that is safe to show. */
export async function runAction(body: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await body();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Check the form and try again." };
    }
    if (error instanceof AppError && error.expose) return { ok: false, error: error.message };
    console.error("[Admin action]", error);
    return { ok: false, error: "Something went wrong. Nothing was changed. Try again." };
  }
}
