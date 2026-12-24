import "server-only";

import { cookies } from "next/headers";

import { assertBodySize } from "@/lib/utils/body";
import { ValidationError } from "@/lib/utils/errors";

const COOKIE = "complaint_session";
const CITIZEN_COOKIE = "citizen_session";

/** Personal data: never kept by a browser or proxy cache. */
export const NO_STORE = { "Cache-Control": "no-store" };

export async function readJson(request: Request): Promise<unknown> {
  assertBodySize(request, 20_000);
  try {
    return await request.json();
  } catch {
    throw new ValidationError();
  }
}

export async function readSession(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

export async function writeSession(value: string): Promise<void> {
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/complaints",
    maxAge: 15 * 60,
  });
}

export async function readCitizen(): Promise<string | undefined> {
  return (await cookies()).get(CITIZEN_COOKIE)?.value;
}

/** An empty value signs the citizen out, together with any opened complaint. */
export async function writeCitizen(value: string, maxAge: number): Promise<void> {
  const jar = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/complaints",
  } as const;
  jar.set(CITIZEN_COOKIE, value, { ...options, maxAge });
  if (!value) jar.set(COOKIE, "", { ...options, maxAge: 0 });
}
