import dns from "node:dns/promises";
import fs from "node:fs";
import path from "node:path";
import type { TLSSocket } from "node:tls";

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { Client, type ClientConfig } from "pg";
import { parseIntoClientConfig } from "pg-connection-string";

import { EXPECTED_STORAGE_BUCKETS } from "@/constants/media";
import {
  checkProjectRefConsistency,
  isPlaceholderValue,
  parsePublicEnv,
  parseServerEnv,
  parseSupabaseAdminEnv,
} from "@/lib/validation/env";

import { buildPgSsl } from "./pg-ssl";

type CheckStatus = "PASS" | "FAIL" | "WARNING" | "NOT CONFIGURED" | "NOT TESTED";

interface CheckResult {
  area: string;
  name: string;
  status: CheckStatus;
  detail: string;
  latencyMs?: number;
}

const EXPECTED_PROJECT_REF =
  process.env.EXPECTED_SUPABASE_PROJECT_REF?.trim() || "tohzrgilkuztwgdrplvk";
const REQUEST_TIMEOUT_MS = 10_000;

const results: CheckResult[] = [];

function record(result: CheckResult): void {
  results.push(result);
}

function maskUrlHostOnly(rawUrl: string | undefined): string {
  if (!rawUrl) return "<missing>";
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return "<invalid-url>";
  }
}

interface EnvFileInspection {
  file: string;
  exists: boolean;
  keys: string[];
  duplicateKeys: string[];
  whitespaceKeys: string[];
  emptyKeys: string[];
  placeholderKeys: string[];
  commentedKeysWithLeadingSpace: string[];
  liveKeysInExample: string[];
}

function inspectEnvFile(fileName: string): EnvFileInspection {
  const fullPath = path.resolve(process.cwd(), fileName);
  if (!fs.existsSync(fullPath)) {
    return {
      file: fileName,
      exists: false,
      keys: [],
      duplicateKeys: [],
      whitespaceKeys: [],
      emptyKeys: [],
      placeholderKeys: [],
      commentedKeysWithLeadingSpace: [],
      liveKeysInExample: [],
    };
  }

  const content = fs.readFileSync(fullPath, "utf8");
  const lines = content.split(/\r?\n/);
  const seen = new Set<string>();
  const duplicateKeys: string[] = [];
  const whitespaceKeys: string[] = [];
  const emptyKeys: string[] = [];
  const placeholderKeys: string[] = [];
  const commentedKeysWithLeadingSpace: string[] = [];
  const liveKeysInExample: string[] = [];
  const keys: string[] = [];

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    if (trimmedLine.startsWith("#")) {
      const commentMatch = trimmedLine.match(/^#\s*([A-Z][A-Z0-9_]+)\s*=(\s+.*)$/);
      if (commentMatch?.[1]) {
        commentedKeysWithLeadingSpace.push(commentMatch[1]);
      }
      continue;
    }

    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    const rawKey = line.slice(0, eqIndex);
    const key = rawKey.trim();
    const rawValue = line.slice(eqIndex + 1);
    const trimmedValue = rawValue.trim();

    keys.push(key);
    if (seen.has(key)) {
      duplicateKeys.push(key);
    }
    seen.add(key);

    if (rawKey !== key || rawValue !== trimmedValue) {
      whitespaceKeys.push(key);
    }
    if (!trimmedValue) {
      emptyKeys.push(key);
    } else {
      if (isPlaceholderValue(trimmedValue)) {
        placeholderKeys.push(key);
      } else if (
        fileName === ".env.example" &&
        /(KEY|SECRET|DATABASE_URL|ANON|SERVICE_ROLE)/i.test(key)
      ) {
        liveKeysInExample.push(key);
      }
    }
  }

  return {
    file: fileName,
    exists: true,
    keys,
    duplicateKeys,
    whitespaceKeys,
    emptyKeys,
    placeholderKeys,
    commentedKeysWithLeadingSpace,
    liveKeysInExample,
  };
}

function loadRuntimeEnvFiles(): string[] {
  const loaded: string[] = [];
  for (const fileName of [".env", ".env.local"]) {
    const filePath = path.resolve(process.cwd(), fileName);
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, override: fileName === ".env.local", quiet: true });
      loaded.push(fileName);
    }
  }
  return loaded;
}

function checkGitIgnoreProtection(): void {
  const gitignorePath = path.resolve(process.cwd(), ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    record({
      area: "Environment",
      name: "Git credential protection",
      status: "FAIL",
      detail: ".gitignore file is missing; .env.local is not protected",
    });
    return;
  }

  const lines = fs
    .readFileSync(gitignorePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim());

  const protectsEnvLocal = lines.includes(".env.local") || lines.includes(".env*.local");
  const protectsDotEnv = lines.includes(".env");

  if (protectsEnvLocal && protectsDotEnv) {
    record({
      area: "Environment",
      name: "Git credential protection",
      status: "PASS",
      detail: ".gitignore excludes .env and .env.local / .env*.local",
    });
  } else {
    record({
      area: "Environment",
      name: "Git credential protection",
      status: "FAIL",
      detail: ".gitignore does not exclude both .env and .env.local",
    });
  }
}

function checkDatabaseUrlFormatting(rawUrl: string): {
  validFormat: boolean;
  hasUnencodedAtInUserInfo: boolean;
  hasSslParam: boolean;
  host: string | null;
} {
  try {
    const parsed = new URL(rawUrl);
    const schemeEnd = rawUrl.indexOf("://");
    const afterScheme = schemeEnd >= 0 ? rawUrl.slice(schemeEnd + 3) : rawUrl;
    const pathStart = afterScheme.indexOf("/");
    const authority = pathStart >= 0 ? afterScheme.slice(0, pathStart) : afterScheme;
    const atCount = (authority.match(/@/g) ?? []).length;

    return {
      validFormat: parsed.protocol === "postgres:" || parsed.protocol === "postgresql:",
      hasUnencodedAtInUserInfo: atCount > 1,
      hasSslParam:
        parsed.searchParams.has("sslmode") ||
        parsed.searchParams.has("ssl") ||
        parsed.searchParams.has("sslrootcert"),
      host: parsed.hostname || null,
    };
  } catch {
    return {
      validFormat: false,
      hasUnencodedAtInUserInfo: false,
      hasSslParam: false,
      host: null,
    };
  }
}

function classifyNetworkOrHttpError(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause as { code?: string; message?: string } | undefined;
    if (cause?.code) {
      return `${cause.code}: ${error.message}`;
    }
    return error.message;
  }
  return "Unknown error";
}

async function verifyEnvironment(): Promise<{
  publicEnv: ReturnType<typeof parsePublicEnv> | null;
  adminEnv: ReturnType<typeof parseSupabaseAdminEnv> | null;
  databaseUrl: string | null;
}> {
  const loadedFiles = loadRuntimeEnvFiles();
  const envLocalInfo = inspectEnvFile(".env.local");
  const envInfo = inspectEnvFile(".env");
  const exampleInfo = inspectEnvFile(".env.example");

  record({
    area: "Environment",
    name: "Runtime environment file detected",
    status: loadedFiles.length > 0 ? "PASS" : "FAIL",
    detail:
      loadedFiles.length > 0
        ? `Loaded ${loadedFiles.join(", ")} (Next.js runtime compatible)`
        : "Neither .env.local nor .env exists; Next.js does not load .env.example",
  });

  for (const info of [envInfo, envLocalInfo, exampleInfo]) {
    if (!info.exists) continue;
    if (info.duplicateKeys.length > 0) {
      record({
        area: "Environment",
        name: `Duplicate declarations (${info.file})`,
        status: "FAIL",
        detail: `Duplicate keys found: ${info.duplicateKeys.join(", ")}`,
      });
    }
    if (info.whitespaceKeys.length > 0) {
      record({
        area: "Environment",
        name: `Whitespace check (${info.file})`,
        status: "WARNING",
        detail: `Leading/trailing whitespace detected on keys: ${info.whitespaceKeys.join(", ")}`,
      });
    }
    if (info.commentedKeysWithLeadingSpace.length > 0) {
      record({
        area: "Environment",
        name: `Commented fallback syntax (${info.file})`,
        status: "WARNING",
        detail: `Commented keys have leading whitespace after '=': ${info.commentedKeysWithLeadingSpace.join(", ")}`,
      });
    }
    if (info.liveKeysInExample.length > 0) {
      record({
        area: "Environment",
        name: "Credential hygiene (.env.example)",
        status: "WARNING",
        detail: `.env.example contains non-placeholder values for: ${info.liveKeysInExample.join(", ")}. Clear and rotate before committing.`,
      });
    }
  }

  checkGitIgnoreProtection();

  let publicEnv: ReturnType<typeof parsePublicEnv> | null = null;
  try {
    publicEnv = parsePublicEnv(process.env);
    record({
      area: "Environment",
      name: "Project URL & client key validation",
      status: "PASS",
      detail: `Host ${maskUrlHostOnly(publicEnv.supabaseUrl)}; key type: ${publicEnv.usedLegacyPublishableKey ? "legacy anon fallback" : "modern publishable"}`,
    });
  } catch (err) {
    record({
      area: "Environment",
      name: "Project URL & client key validation",
      status: "FAIL",
      detail: err instanceof Error ? err.message : "Invalid public Supabase env",
    });
  }

  let adminEnv: ReturnType<typeof parseSupabaseAdminEnv> | null = null;
  try {
    adminEnv = parseSupabaseAdminEnv(process.env);
    record({
      area: "Environment",
      name: "Secret / service-role key validation",
      status: "PASS",
      detail: `Key type: ${adminEnv.usedLegacySecretKey ? "legacy service_role fallback" : "modern secret"}`,
    });
  } catch (err) {
    record({
      area: "Environment",
      name: "Secret / service-role key validation",
      status: "FAIL",
      detail: err instanceof Error ? err.message : "Invalid admin Supabase env",
    });
  }

  const refCheck = checkProjectRefConsistency(process.env, EXPECTED_PROJECT_REF);
  record({
    area: "Environment",
    name: "Project reference consistency",
    status: refCheck.consistent ? "PASS" : "FAIL",
    detail: refCheck.consistent
      ? `All detected project references match expected ref (${EXPECTED_PROJECT_REF})`
      : refCheck.mismatches.join("; ") || "Unable to confirm project reference",
  });

  if (!process.env.SUPABASE_PROJECT_REF?.trim()) {
    record({
      area: "Environment",
      name: "SUPABASE_PROJECT_REF variable",
      status: "WARNING",
      detail: "SUPABASE_PROJECT_REF is not set in runtime environment",
    });
  }

  let databaseUrl: string | null = null;
  try {
    const serverEnv = parseServerEnv(process.env);
    databaseUrl = serverEnv.databaseUrl;
    const dbFmt = checkDatabaseUrlFormatting(databaseUrl);
    if (dbFmt.hasUnencodedAtInUserInfo) {
      record({
        area: "Environment",
        name: "Database URL validation",
        status: "WARNING",
        detail:
          "DATABASE_URL contains unencoded '@' in password; percent-encode as '%40' for strict RFC-3986 URI parsers",
      });
    } else if (!dbFmt.hasSslParam) {
      record({
        area: "Environment",
        name: "Database URL validation",
        status: "WARNING",
        detail: `Valid PostgreSQL URL for host ${dbFmt.host}; no explicit sslmode query parameter specified`,
      });
    } else {
      record({
        area: "Environment",
        name: "Database URL validation",
        status: "PASS",
        detail: `Valid PostgreSQL URL for host ${dbFmt.host} with SSL parameter`,
      });
    }
  } catch (err) {
    record({
      area: "Environment",
      name: "Database URL & server env validation",
      status: "FAIL",
      detail: err instanceof Error ? err.message : "Invalid server environment",
    });
  }

  return { publicEnv, adminEnv, databaseUrl };
}

async function verifySupabaseApiAndServices(
  publicEnv: ReturnType<typeof parsePublicEnv> | null,
  adminEnv: ReturnType<typeof parseSupabaseAdminEnv> | null,
): Promise<void> {
  if (!publicEnv) {
    record({
      area: "Supabase API",
      name: "Public Supabase API connectivity",
      status: "NOT CONFIGURED",
      detail: "Public Supabase URL or publishable/anon key is missing",
    });
  } else {
    try {
      const hostname = new URL(publicEnv.supabaseUrl).hostname;
      const ipv4 = await dns.resolve4(hostname).catch(() => [] as string[]);
      const ipv6 = await dns.resolve6(hostname).catch(() => [] as string[]);
      record({
        area: "Supabase API",
        name: "API DNS resolution",
        status: ipv4.length > 0 || ipv6.length > 0 ? "PASS" : "FAIL",
        detail: `${hostname} resolved (IPv4: ${ipv4.length}, IPv6: ${ipv6.length})`,
      });
    } catch (err) {
      record({
        area: "Supabase API",
        name: "API DNS resolution",
        status: "FAIL",
        detail: classifyNetworkOrHttpError(err),
      });
    }

    // Auth service health & settings (read-only)
    try {
      const t0 = performance.now();
      const authHealthRes = await fetch(`${publicEnv.supabaseUrl}/auth/v1/health`, {
        headers: { apikey: publicEnv.supabasePublishableKey },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const latencyMs = Math.round(performance.now() - t0);

      if (authHealthRes.ok) {
        const settingsRes = await fetch(`${publicEnv.supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: publicEnv.supabasePublishableKey },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        const settingsJson = (await settingsRes.json().catch(() => null)) as {
          external?: { email?: boolean; phone?: boolean };
          disable_signup?: boolean;
        } | null;

        record({
          area: "Authentication",
          name: "Supabase Auth service",
          status: settingsRes.ok ? "PASS" : "WARNING",
          latencyMs,
          detail: settingsJson
            ? `Auth reachable (HTTP ${authHealthRes.status}); email=${String(settingsJson.external?.email)}, phone=${String(settingsJson.external?.phone)}, disable_signup=${String(settingsJson.disable_signup)}`
            : `Auth health HTTP ${authHealthRes.status}; settings HTTP ${settingsRes.status}`,
        });
      } else {
        record({
          area: "Authentication",
          name: "Supabase Auth service",
          status: "FAIL",
          latencyMs,
          detail: `Auth health returned HTTP ${authHealthRes.status}`,
        });
      }
    } catch (err) {
      record({
        area: "Authentication",
        name: "Supabase Auth service",
        status: "FAIL",
        detail: `Network failure: ${classifyNetworkOrHttpError(err)}`,
      });
    }

    // Public PostgREST probe (empty database / missing probe table is expected!)
    try {
      const pubClient = createClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const t0 = performance.now();
      const probe = await pubClient.from("__phase02a_health_probe__").select("*").limit(1);
      const latencyMs = Math.round(performance.now() - t0);

      if (!probe.error || probe.error.code === "PGRST205" || probe.error.code === "42P01") {
        record({
          area: "PostgREST",
          name: "Public API key & PostgREST availability",
          status: "PASS",
          latencyMs,
          detail:
            "Publishable/anon key accepted by PostgREST (no application tables created yet: PGRST205)",
        });
      } else if (probe.status === 401 || probe.status === 403) {
        record({
          area: "PostgREST",
          name: "Public API key & PostgREST availability",
          status: "FAIL",
          latencyMs,
          detail: `Credentials or permissions rejected (HTTP ${probe.status}: ${probe.error.message})`,
        });
      } else {
        record({
          area: "PostgREST",
          name: "Public API key & PostgREST availability",
          status: "WARNING",
          latencyMs,
          detail: `PostgREST responded with status ${probe.status} (${probe.error.code ?? "unknown"})`,
        });
      }
    } catch (err) {
      record({
        area: "PostgREST",
        name: "Public API key & PostgREST availability",
        status: "FAIL",
        detail: `Network error: ${classifyNetworkOrHttpError(err)}`,
      });
    }
  }

  if (!adminEnv) {
    record({
      area: "Supabase API",
      name: "Privileged API connectivity",
      status: "NOT CONFIGURED",
      detail: "SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY is missing",
    });
    return;
  }

  const adminClient = createClient(adminEnv.supabaseUrl, adminEnv.supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Privileged PostgREST check
  try {
    const t0 = performance.now();
    const restRes = await fetch(`${adminEnv.supabaseUrl}/rest/v1/`, {
      headers: {
        apikey: adminEnv.supabaseSecretKey,
        Authorization: `Bearer ${adminEnv.supabaseSecretKey}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const latencyMs = Math.round(performance.now() - t0);

    record({
      area: "Supabase API",
      name: "Privileged secret/service-role key acceptance",
      status: restRes.ok ? "PASS" : "FAIL",
      latencyMs,
      detail: restRes.ok
        ? `PostgREST OpenAPI schema accessible with privileged key (HTTP ${restRes.status})`
        : `Privileged key rejected or PostgREST unavailable (HTTP ${restRes.status})`,
    });
  } catch (err) {
    record({
      area: "Supabase API",
      name: "Privileged secret/service-role key acceptance",
      status: "FAIL",
      detail: classifyNetworkOrHttpError(err),
    });
  }

  // Privileged Auth Admin check (read-only page size 1, never logs user info)
  try {
    const t0 = performance.now();
    const { error } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1 });
    const latencyMs = Math.round(performance.now() - t0);

    record({
      area: "Authentication",
      name: "Privileged Auth admin connectivity",
      status: error ? "FAIL" : "PASS",
      latencyMs,
      detail: error
        ? `Auth admin check failed: ${error.message}`
        : "Auth admin endpoint reachable (user records not printed)",
    });
  } catch (err) {
    record({
      area: "Authentication",
      name: "Privileged Auth admin connectivity",
      status: "FAIL",
      detail: classifyNetworkOrHttpError(err),
    });
  }

  // Storage & Bucket verification (read-only)
  try {
    const t0 = performance.now();
    const { data: buckets, error } = await adminClient.storage.listBuckets();
    const latencyMs = Math.round(performance.now() - t0);

    if (error || !buckets) {
      record({
        area: "Storage",
        name: "Storage service availability",
        status: "FAIL",
        latencyMs,
        detail: error?.message ?? "Unable to list storage buckets",
      });
      return;
    }

    record({
      area: "Storage",
      name: "Storage service availability",
      status: "PASS",
      latencyMs,
      detail: `Storage API reachable; found ${buckets.length} bucket(s)`,
    });

    const byName = new Map(buckets.map((b) => [b.name, b]));
    for (const expected of EXPECTED_STORAGE_BUCKETS) {
      const actual = byName.get(expected.name);
      if (!actual) {
        record({
          area: "Storage Buckets",
          name: expected.name,
          status: "FAIL",
          detail: `Missing bucket (expected ${expected.public ? "public" : "private"})`,
        });
        continue;
      }

      const visibilityMatches = actual.public === expected.public;
      const restrictions = `file_size_limit=${actual.file_size_limit ?? "unset"}, allowed_mime_types=${actual.allowed_mime_types?.join(",") ?? "unset"}`;

      record({
        area: "Storage Buckets",
        name: expected.name,
        status: visibilityMatches ? "PASS" : "FAIL",
        detail: visibilityMatches
          ? `Exists (${actual.public ? "public" : "private"}); ${restrictions}`
          : `Visibility mismatch: actual=${actual.public ? "public" : "private"}, expected=${expected.public ? "public" : "private"}; ${restrictions}`,
      });
    }
  } catch (err) {
    record({
      area: "Storage",
      name: "Storage service availability",
      status: "FAIL",
      detail: classifyNetworkOrHttpError(err),
    });
  }
}

async function verifyPostgreSql(databaseUrl: string | null): Promise<void> {
  if (!databaseUrl) {
    record({
      area: "PostgreSQL",
      name: "PostgreSQL direct connectivity",
      status: "NOT CONFIGURED",
      detail: "DATABASE_URL is not configured or invalid",
    });
    return;
  }

  let pgConfig: ClientConfig;
  try {
    pgConfig = parseIntoClientConfig(databaseUrl) as ClientConfig;
  } catch (err) {
    record({
      area: "PostgreSQL",
      name: "PostgreSQL connection string parsing",
      status: "FAIL",
      detail: err instanceof Error ? err.message : "Failed to parse DATABASE_URL",
    });
    return;
  }

  const dbHost = typeof pgConfig.host === "string" ? pgConfig.host : null;
  if (dbHost) {
    const ipv4 = await dns.resolve4(dbHost).catch(() => [] as string[]);
    const ipv6 = await dns.resolve6(dbHost).catch(() => [] as string[]);
    record({
      area: "PostgreSQL",
      name: "Database DNS resolution",
      status: ipv4.length > 0 ? "PASS" : ipv6.length > 0 ? "WARNING" : "FAIL",
      detail:
        ipv4.length === 0 && ipv6.length > 0
          ? `${dbHost} resolves to IPv6 only (no IPv4 A record). IPv4-only environments require the Supabase Session Pooler connection string.`
          : `${dbHost} resolved (IPv4: ${ipv4.length}, IPv6: ${ipv6.length})`,
    });
  }

  let client: Client;
  try {
    // Replaces any ssl settings parsed from the URL, so the URL cannot weaken verification.
    client = new Client({
      ...pgConfig,
      ssl: buildPgSsl(process.env.SUPABASE_DB_SSL_ROOT_CERT),
      connectionTimeoutMillis: REQUEST_TIMEOUT_MS,
    });
  } catch (err) {
    record({
      area: "PostgreSQL",
      name: "SSL root certificate",
      status: "FAIL",
      detail: err instanceof Error ? err.message : "Unable to load the SSL root certificate",
    });
    record({
      area: "PostgreSQL",
      name: "Encrypted TLS PostgreSQL connection",
      status: "NOT TESTED",
      detail: "Certificate could not be loaded",
    });
    return;
  }

  try {
    const t0 = performance.now();
    await client.connect();
    const latencyMs = Math.round(performance.now() - t0);

    const basic = await client.query<{
      connection_test: number;
      current_database: string;
      current_user: string;
      version: string;
      now: Date;
    }>("SELECT 1 AS connection_test, current_database(), current_user, version(), NOW()");

    // The client's own socket proves what was verified on this side of the connection.
    const socket = (client as unknown as { connection: { stream: TLSSocket } }).connection.stream;
    const verified = socket.encrypted === true && socket.authorized === true;

    // Behind a pooler this view describes the pooler-to-database leg, not the client's.
    const sslInfo = await client.query<{
      ssl: boolean;
      version: string | null;
      cipher: string | null;
    }>("SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid()");

    const row = basic.rows[0];
    const serverLeg = sslInfo.rows[0];

    record({
      area: "PostgreSQL",
      name: "Encrypted TLS PostgreSQL connection",
      status: row?.connection_test === 1 && verified ? "PASS" : "FAIL",
      latencyMs,
      detail: `db=${row?.current_database}, user=${row?.current_user}, clientTls=${verified ? "verified" : "unverified"} (${socket.getProtocol?.() ?? "none"}, ${socket.getCipher?.()?.name ?? "none"}), pg_stat_ssl=${String(serverLeg?.ssl)} (${serverLeg?.version ?? "none"}, ${serverLeg?.cipher ?? "none"}), server=${row?.version?.split(",")[0]}`,
    });

    // Catalog metadata only; never reads application rows.
    const meta = await client.query<Record<string, string | null>>(`
      SELECT
        (SELECT string_agg(nspname, ', ' ORDER BY nspname) FROM pg_namespace
          WHERE nspname !~ '^pg_(toast|temp)') AS schemas,
        (SELECT string_agg(tablename, ', ') FROM pg_tables WHERE schemaname = 'public') AS tables,
        (SELECT string_agg(tablename || ':' || policyname, ', ') FROM pg_policies
          WHERE schemaname IN ('public', 'storage')) AS policies,
        (SELECT string_agg(proname, ', ') FROM pg_proc
          WHERE pronamespace = 'public'::regnamespace) AS functions,
        (SELECT string_agg(tgname, ', ') FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
          WHERE NOT tgisinternal AND c.relnamespace = 'public'::regnamespace) AS triggers,
        (SELECT string_agg(evtname, ', ') FROM pg_event_trigger) AS event_triggers,
        (SELECT string_agg(extname || '@' || extversion, ', ' ORDER BY extname)
          FROM pg_extension) AS extensions
    `);

    record({
      area: "Database Readiness",
      name: "Database object metadata",
      status: "PASS",
      detail: Object.entries(meta.rows[0] ?? {})
        .map(([key, value]) => `${key}=${value ?? "none"}`)
        .join("; "),
    });
  } catch (err) {
    const pgErr = err as { code?: string; message?: string };
    const code = pgErr.code ?? "UNKNOWN";
    let detail = `TLS PostgreSQL connection failed (${code})`;

    if (
      code === "SELF_SIGNED_CERT_IN_CHAIN" ||
      code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" ||
      code === "DEPTH_ZERO_SELF_SIGNED_CERT" ||
      code === "ERR_TLS_CERT_ALTNAME_INVALID"
    ) {
      detail =
        `TLS certificate verification failed (${code}): direct Supabase Postgres uses Supabase Root 2021 CA which is not in the default Node CA trust store. ` +
        `Download the CA certificate from Supabase Dashboard -> Database Settings -> SSL Configuration, save it as certs/supabase-ca.crt and set SUPABASE_DB_SSL_ROOT_CERT to that path.`;
    } else if (
      code === "ENETUNREACH" ||
      code === "EHOSTUNREACH" ||
      code === "ETIMEDOUT" ||
      code === "ENOTFOUND"
    ) {
      detail = `Network connectivity failed (${code}), likely due to IPv6-only direct DB host. Use the Supabase Session Pooler connection string from the Connect dashboard.`;
    } else if (code === "28P01" || code === "28000") {
      detail = `Database authentication failed (${code}). Check PostgreSQL username/password in DATABASE_URL.`;
    }

    record({
      area: "PostgreSQL",
      name: "Encrypted TLS PostgreSQL connection",
      status: "FAIL",
      detail,
    });
    record({
      area: "Database Readiness",
      name: "Database object metadata",
      status: "NOT TESTED",
      detail: "Requires a verified TLS PostgreSQL connection",
    });
  } finally {
    await client.end().catch(() => {});
  }
}

async function main(): Promise<void> {
  console.log("=== Supabase & PostgreSQL Verification ===");
  const { publicEnv, adminEnv, databaseUrl } = await verifyEnvironment();
  await verifySupabaseApiAndServices(publicEnv, adminEnv);
  await verifyPostgreSql(databaseUrl);

  console.log("");
  for (const item of results) {
    const latency = item.latencyMs !== undefined ? ` (${item.latencyMs}ms)` : "";
    console.log(`[${item.status}] ${item.area} :: ${item.name}${latency}`);
    console.log(`    ${item.detail}`);
  }

  const hasFail = results.some((r) => r.status === "FAIL");
  const hasWarning = results.some((r) => r.status === "WARNING");

  console.log("");
  console.log(
    `Summary: ${results.filter((r) => r.status === "PASS").length} PASS, ` +
      `${results.filter((r) => r.status === "WARNING").length} WARNING, ` +
      `${results.filter((r) => r.status === "FAIL").length} FAIL, ` +
      `${results.filter((r) => r.status === "NOT CONFIGURED").length} NOT CONFIGURED, ` +
      `${results.filter((r) => r.status === "NOT TESTED").length} NOT TESTED`,
  );

  if (hasFail) {
    process.exit(1);
  }
  if (hasWarning) {
    process.exit(0);
  }
}

main().catch((err) => {
  console.error(
    "Verification script crashed:",
    err instanceof Error ? err.message : "Unknown error",
  );
  process.exit(1);
});
