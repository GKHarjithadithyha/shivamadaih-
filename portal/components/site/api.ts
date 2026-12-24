import type { ApiResponse } from "@/types/api";

export type Problem = "limit" | "access" | "unavailable" | "busy" | "invalid" | "photo" | "failed";

export class RequestProblem extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

const PROBLEMS: Record<number, Problem> = {
  400: "invalid",
  401: "access",
  413: "photo",
  415: "photo",
  429: "limit",
  503: "unavailable",
};

/** Calls the public API and turns every failure into a kind the forms can translate. */
export async function callApi<T>(path: string, body?: FormData | object): Promise<T> {
  const response = await fetch(`/api/v1/complaints${path}`, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    ...(body instanceof FormData
      ? { body }
      : body && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
  const result = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!result?.success) {
    // The SMS provider being briefly down is not the same as SMS never being set up.
    if (result?.error.code === "SMS_UNAVAILABLE") throw new RequestProblem("busy");
    throw new RequestProblem(PROBLEMS[response.status] ?? "failed");
  }
  return result.data as T;
}

export const problemOf = (error: unknown): Problem =>
  error instanceof RequestProblem ? error.problem : "failed";

export function problemText(problem: Problem, kn: boolean): string {
  const text: Record<Problem, [en: string, kn: string]> = {
    limit: ["Too many attempts. Please try again later.", "ಹಲವು ಪ್ರಯತ್ನಗಳಾಗಿವೆ. ದಯವಿಟ್ಟು ನಂತರ ಪ್ರಯತ್ನಿಸಿ."],
    access: [
      "Invalid or expired access. Check your details and request a new code.",
      "ಪ್ರವೇಶ ಅಮಾನ್ಯ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ. ಹೊಸ ಕೋಡ್ ಪಡೆಯಿರಿ.",
    ],
    unavailable: [
      "This service is not available yet. Please contact the office.",
      "ಈ ಸೇವೆ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    ],
    busy: [
      "Verification is temporarily unavailable. Please try again in a few minutes.",
      "ಪರಿಶೀಲನೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಲವು ನಿಮಿಷಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    ],
    invalid: ["Please check your entries and try again.", "ದಯವಿಟ್ಟು ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    photo: [
      "This photo cannot be used. Choose a JPEG, PNG or WebP photo up to 10 MB.",
      "ಈ ಫೋಟೋ ಬಳಸಲು ಸಾಧ್ಯವಿಲ್ಲ. 10 MB ವರೆಗಿನ JPEG, PNG ಅಥವಾ WebP ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.",
    ],
    failed: ["Could not save. Check your entries and retry.", "ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
  };
  return text[problem][kn ? 1 : 0];
}
