import fs from "node:fs";
import type { ConnectionOptions } from "node:tls";

/**
 * TLS options for PostgreSQL. Certificate and hostname verification are always on.
 * With no CA path, Node's default trust store is used.
 */
export function buildPgSsl(caPath: string | undefined): ConnectionOptions {
  const file = caPath?.trim();
  if (!file) return { rejectUnauthorized: true };

  if (!fs.existsSync(file)) {
    throw new Error(
      `SUPABASE_DB_SSL_ROOT_CERT file not found: ${file}. Download it from Supabase Dashboard -> Database Settings -> SSL Configuration.`,
    );
  }
  const ca = fs.readFileSync(file, "utf8");
  if (!ca.includes("BEGIN CERTIFICATE")) {
    throw new Error(`SUPABASE_DB_SSL_ROOT_CERT is not a PEM certificate: ${file}`);
  }
  return { rejectUnauthorized: true, ca };
}
