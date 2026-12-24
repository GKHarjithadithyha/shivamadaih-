import "server-only";

/**
 * Messages go to an HTTPS webhook in front of the office's SMS provider:
 * POST {phone, type: "otp", code, expiresInMinutes} with a bearer token.
 */
function getSmsEnv() {
  const url = process.env.SMS_WEBHOOK_URL?.trim() ?? "";
  const token = process.env.SMS_WEBHOOK_TOKEN?.trim() ?? "";
  // Plain http is accepted only on this computer, for tests.
  const safe = url.startsWith("https://") || url.startsWith("http://127.0.0.1:");
  return safe && token ? { url, token } : null;
}

export const isSmsConfigured = () => getSmsEnv() !== null;

export async function sendVerificationCode(phone: string, code: string): Promise<void> {
  const env = getSmsEnv();
  if (!env) throw new Error("SMS is not configured");
  const response = await fetch(env.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ phone, type: "otp", code, expiresInMinutes: 5 }),
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`SMS provider answered ${response.status}`);
}
