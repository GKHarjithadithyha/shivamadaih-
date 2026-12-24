import "server-only";

/**
 * Codes go out through Twilio Verify when its three variables are set. Otherwise they go to an
 * HTTPS webhook in front of the office's SMS provider:
 * POST {phone, type: "otp", code, expiresInMinutes} with a bearer token.
 */
export type SmsProvider = "twilio" | "webhook";

/** Twilio's answer to a code: approved, refused (wrong, expired, used, too many tries) or no answer. */
export type CheckResult = "approved" | "rejected" | "unavailable";

const SMS_TIMEOUT_MS = 10_000;

function getWebhookEnv() {
  const url = process.env.SMS_WEBHOOK_URL?.trim() ?? "";
  const token = process.env.SMS_WEBHOOK_TOKEN?.trim() ?? "";
  // Plain http is accepted only on this computer, for tests.
  const safe = url.startsWith("https://") || url.startsWith("http://127.0.0.1:");
  return safe && token ? { url, token } : null;
}

function getTwilioEnv() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim() ?? "";
  const valid =
    /^AC[0-9a-f]{32}$/.test(accountSid) && /^VA[0-9a-f]{32}$/.test(serviceSid) && authToken !== "";
  return valid ? { accountSid, authToken, serviceSid } : null;
}

export function smsProvider(): SmsProvider | null {
  if (getTwilioEnv()) return "twilio";
  return getWebhookEnv() ? "webhook" : null;
}

export async function sendVerificationCode(phone: string, code: string): Promise<void> {
  const env = getWebhookEnv();
  if (!env) throw new Error("SMS is not configured");
  return postWebhook(env, { phone, type: "otp", code, expiresInMinutes: 5 });
}

async function postWebhook(
  env: NonNullable<ReturnType<typeof getWebhookEnv>>,
  payload: Record<string, string | number>,
) {
  const response = await fetch(env.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(SMS_TIMEOUT_MS),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`SMS provider answered ${response.status}`);
}

function twilio(endpoint: "Verifications" | "VerificationCheck", form: Record<string, string>) {
  const env = getTwilioEnv();
  if (!env) throw new Error("Twilio Verify is not configured");
  return postTwilio(
    `https://verify.twilio.com/v2/Services/${env.serviceSid}/${endpoint}`,
    env,
    form,
  );
}

function postTwilio(
  url: string,
  env: { accountSid: string; authToken: string },
  form: Record<string, string>,
) {
  const credentials = Buffer.from(`${env.accountSid}:${env.authToken}`).toString("base64");
  return fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(SMS_TIMEOUT_MS),
    redirect: "error",
  });
}

/** The form takes ten digits; Twilio needs the international form. */
const international = (phone: string) => `+91${phone}`;

export async function startTwilioVerification(phone: string): Promise<"started" | "unavailable"> {
  try {
    const response = await twilio("Verifications", { To: international(phone), Channel: "sms" });
    if (response.status === 201) return "started";
  } catch {
    // Includes timeouts. Never log the provider request or the citizen's number.
  }
  console.error("[SMS] Twilio Verify start unavailable");
  return "unavailable";
}

export async function checkTwilioVerification(phone: string, code: string): Promise<CheckResult> {
  let response: Response;
  try {
    response = await twilio("VerificationCheck", { To: international(phone), Code: code });
  } catch (error) {
    console.error(
      "[SMS] Twilio Verify check failed",
      error instanceof Error ? error.name : "error",
    );
    return "unavailable";
  }
  if (response.status === 200) {
    const body = (await response.json().catch(() => null)) as { status?: unknown } | null;
    if (body?.status === "approved") return "approved";
    switch (body?.status) {
      case "pending":
      case "canceled":
      case "expired":
      case "max_attempts_reached":
      case "failed":
      case "deleted":
        return "rejected";
      default:
        return "unavailable";
    }
  }
  // 400 malformed code, 404 expired or already used, 429 too many checks.
  if ([400, 404, 429].includes(response.status)) return "rejected";
  console.error("[SMS] Twilio Verify check answered", response.status);
  return "unavailable";
}

export function messagingConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const serviceSid = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim() ?? "";
  return /^AC[0-9a-f]{32}$/i.test(accountSid) && authToken && /^MG[0-9a-f]{32}$/i.test(serviceSid)
    ? { accountSid, authToken, serviceSid }
    : getWebhookEnv();
}

export async function sendStatusSms(
  env: NonNullable<ReturnType<typeof messagingConfig>>,
  phone: string,
  reference: string,
  status: string,
) {
  const body = `Complaint ${reference} is now ${status.replace("_", " ")}.`;
  if ("url" in env)
    return postWebhook(env, { phone, type: "status", reference, status, message: body });
  const response = await postTwilio(
    "https://api.twilio.com/2010-04-01/Accounts/" + env.accountSid + "/Messages.json",
    env,
    { To: international(phone), MessagingServiceSid: env.serviceSid, Body: body },
  );
  if (response.status !== 201) throw new Error("Message not accepted");
}
