// Checks the variables the app and its scripts need. Reports names and a status only: never a
// value, part of a value or its length. Used by scripts/check-env.ts. No network calls.
import fs from "node:fs";

import { checkProjectRefConsistency, isPlaceholderValue } from "./env";

export type Status = "ok" | "missing" | "empty" | "placeholder" | "invalid format" | "not set";

export interface CheckRow {
  group: string;
  name: string;
  status: Status;
  required: boolean;
  note?: string;
}

export interface EnvReport {
  rows: CheckRow[];
  crossChecks: { ok: boolean; note: string }[];
  smsProvider: "Twilio Verify" | "webhook" | "none";
  problems: number;
}

type Values = Record<string, string | undefined>;

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/;

function jwtRole(value: string): string | null {
  const payload = value.split(".")[1];
  if (value.split(".").length !== 3 || !payload) return null;
  try {
    const role = (
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { role?: unknown }
    ).role;
    return typeof role === "string" ? role : null;
  } catch {
    return null;
  }
}

function url(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Format rule per variable: undefined when it passes, else a reason that names no value. */
const RULES: Record<string, (value: string) => string | undefined> = {
  NEXT_PUBLIC_SUPABASE_URL: (v) => {
    const u = url(v);
    if (!u) return "not a URL";
    if (u.protocol === "https:" && u.hostname.endsWith(".supabase.co")) return undefined;
    return LOCAL_HOST.test(u.hostname) ? undefined : "expected https://<ref>.supabase.co";
  },
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: (v) =>
    v.startsWith("sb_publishable_") || jwtRole(v) === "anon"
      ? undefined
      : "expected a publishable (sb_publishable_) or anon key",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: (v) =>
    jwtRole(v) === "anon" || v.startsWith("sb_publishable_") ? undefined : "expected an anon key",
  SUPABASE_SECRET_KEY: (v) =>
    v.startsWith("sb_secret_") || jwtRole(v) === "service_role"
      ? undefined
      : "expected a secret (sb_secret_) or service_role key",
  SUPABASE_SERVICE_ROLE_KEY: (v) =>
    jwtRole(v) === "service_role" || v.startsWith("sb_secret_")
      ? undefined
      : "expected a service_role key",
  APP_URL: (v) => {
    const u = url(v);
    if (!u) return "not a URL";
    if (u.protocol === "https:" || LOCAL_HOST.test(u.hostname)) return undefined;
    return "must be https outside this computer";
  },
  // next dev and next build set NODE_ENV themselves; a value from the env file makes next build refuse to run.
  NODE_ENV: () => "remove it: next dev and next build set NODE_ENV themselves",
  TWILIO_ACCOUNT_SID: (v) => (/^AC[0-9a-f]{32}$/.test(v) ? undefined : "expected AC + 32 hex"),
  TWILIO_AUTH_TOKEN: (v) => (/^[0-9a-f]{32}$/.test(v) ? undefined : "expected 32 hex characters"),
  TWILIO_VERIFY_SERVICE_SID: (v) =>
    /^VA[0-9a-f]{32}$/.test(v) ? undefined : "expected VA + 32 hex",
  TWILIO_MESSAGING_SERVICE_SID: (v) =>
    /^MG[0-9a-f]{32}$/i.test(v) ? undefined : "expected MG + 32 hex",
  SMS_WEBHOOK_URL: (v) =>
    v.startsWith("https://") || v.startsWith("http://127.0.0.1:") ? undefined : "must be https",
  SMS_WEBHOOK_TOKEN: () => undefined,
  CITIZEN_OTP_REQUIRED: (v) =>
    v === "true" || v === "false" ? undefined : "expected true or false",
  DATABASE_URL: (v) => {
    const u = url(v);
    if (!u || !/^postgres(ql)?:$/.test(u.protocol)) return "expected postgresql://";
    return u.searchParams.get("sslmode") === "disable"
      ? "sslmode=disable is not allowed"
      : undefined;
  },
  SUPABASE_DB_SSL_ROOT_CERT: (v) =>
    fs.existsSync(v) && fs.statSync(v).isFile() ? undefined : "file not found",
  SUPABASE_PROJECT_REF: (v) =>
    /^[a-z0-9]{20}$/.test(v) ? undefined : "expected 20 lowercase characters",
  EXPECTED_SUPABASE_PROJECT_REF: (v) =>
    /^[a-z0-9]{20}$/.test(v) ? undefined : "expected 20 lowercase characters",
};

const LEGACY_TOOLING = [
  "SUPABASE_URL",
  "CLOUDINARY_URL",
  "LOCAL_ONLY",
  "LOCAL_PASSWORD",
  "LOCAL_EDITOR_PASSWORD",
  "LOCAL_OFFICER_PASSWORD",
  "SESSION_SECRET",
];

function check(values: Values, group: string, name: string, required: boolean): CheckRow {
  const raw = values[name];
  const row = (status: Status, note?: string): CheckRow => ({
    group,
    name,
    status,
    required,
    note,
  });
  if (raw === undefined) return row(required ? "missing" : "not set");
  const value = raw.trim();
  if (value === "") return row(required ? "empty" : "not set");
  if (isPlaceholderValue(value)) return row("placeholder");
  const reason = RULES[name]?.(value);
  return reason ? row("invalid format", reason) : row("ok");
}

const set = (values: Values, name: string) => (values[name]?.trim() ?? "") !== "";

export function checkEnvironment(values: Values): EnvReport {
  const rows: CheckRow[] = [];
  const add = (group: string, names: string[], required: (name: string) => boolean) =>
    names.forEach((name) => rows.push(check(values, group, name, required(name))));

  const legacyPublic = set(values, "NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const legacySecret = set(values, "SUPABASE_SERVICE_ROLE_KEY");
  add(
    "Public",
    [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ],
    (n) =>
      n === "NEXT_PUBLIC_SUPABASE_URL" ||
      (n === "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" && !legacyPublic),
  );
  add(
    "Server",
    ["SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY", "APP_URL", "NODE_ENV"],
    (n) => n === "APP_URL" || (n === "SUPABASE_SECRET_KEY" && !legacySecret),
  );

  // Same test as modules/complaints/guest-mode.ts: only the exact word "false" turns codes off.
  const guestMode = values.CITIZEN_OTP_REQUIRED?.trim() === "false";
  add("Complaints", ["CITIZEN_OTP_REQUIRED"], () => false);

  const twilioNames = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"];
  const webhookNames = ["SMS_WEBHOOK_URL", "SMS_WEBHOOK_TOKEN"];
  const twilioStarted = twilioNames.some((n) => set(values, n));
  const webhookStarted = webhookNames.some((n) => set(values, n));
  // One provider is needed unless guest mode is on. A half-filled one is always an error.
  add("SMS", twilioNames, () => twilioStarted || (!webhookStarted && !guestMode));
  add("SMS", webhookNames, () => webhookStarted);
  // Status messages only; without it they go to the webhook, or are not sent.
  add("SMS", ["TWILIO_MESSAGING_SERVICE_SID"], () => false);
  const complete = (names: string[]) =>
    names.every((n) => rows.find((r) => r.name === n)?.status === "ok");
  const smsProvider = complete(twilioNames)
    ? "Twilio Verify"
    : complete(webhookNames)
      ? "webhook"
      : "none";

  add(
    "Database scripts",
    [
      "DATABASE_URL",
      "SUPABASE_DB_SSL_ROOT_CERT",
      "SUPABASE_PROJECT_REF",
      "EXPECTED_SUPABASE_PROJECT_REF",
    ],
    (n) => n === "DATABASE_URL",
  );
  add("Earlier tooling only (not read by the app)", LEGACY_TOOLING, () => false);

  const crossChecks: EnvReport["crossChecks"] = [];
  const refs = checkProjectRefConsistency(
    values,
    values.EXPECTED_SUPABASE_PROJECT_REF?.trim() || undefined,
  );
  const sources = Object.entries(refs.detectedRefs)
    .filter(([, ref]) => ref !== null)
    .map(([name]) => name);
  crossChecks.push(
    refs.mismatches.length === 0
      ? {
          ok: sources.length > 0,
          note: sources.length
            ? `project ref agrees in ${sources.join(", ")}`
            : "no project ref found",
        }
      : {
          ok: false,
          note: `project ref differs in ${refs.mismatches.map((m) => m.split(" ")[0]).join(", ")}`,
        },
  );
  const exposed = Object.keys(values).filter((name) => {
    const value = values[name]?.trim() ?? "";
    return (
      name.startsWith("NEXT_PUBLIC_") &&
      (value.startsWith("sb_secret_") || jwtRole(value) === "service_role")
    );
  });
  crossChecks.push(
    exposed.length
      ? { ok: false, note: `a secret key is in a public variable: ${exposed.join(", ")}` }
      : { ok: true, note: "no secret key in a NEXT_PUBLIC_ variable" },
  );
  crossChecks.push({
    ok: guestMode || smsProvider !== "none",
    note: guestMode
      ? "guest complaints are on: no SMS codes are sent"
      : `SMS provider for tracking codes: ${smsProvider}`,
  });

  const failing = (r: CheckRow) =>
    r.status === "placeholder" ||
    r.status === "invalid format" ||
    (r.required && r.status !== "ok");
  const problems = rows.filter(failing).length + crossChecks.filter((c) => !c.ok).length;
  return { rows, crossChecks, smsProvider, problems };
}

export function formatReport(report: EnvReport): string {
  const lines = ["Environment check. Values are never shown."];
  let group = "";
  for (const row of report.rows) {
    if (row.group !== group) lines.push("", (group = row.group));
    const need = row.required ? "required" : "optional";
    lines.push(
      `  ${row.status.padEnd(15)} ${row.name.padEnd(38)} ${need}${row.note ? `, ${row.note}` : ""}`,
    );
  }
  lines.push("", "Cross-checks");
  for (const c of report.crossChecks)
    lines.push(`  ${(c.ok ? "ok" : "problem").padEnd(15)} ${c.note}`);
  lines.push("", report.problems ? `${report.problems} problem(s) found.` : "No problems found.");
  return lines.join("\n");
}
