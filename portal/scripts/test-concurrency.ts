// Runs the migrations on a disposable real PostgreSQL 17 server and races concurrent writers.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import EmbeddedPostgres from "embedded-postgres";

import { migrationFiles, SUPABASE_STUB } from "../tests/database/supabase-stub";

const WRITERS = 20;
const PER_WRITER = 25;

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rsm-pg-"));
  const server = new EmbeddedPostgres({
    databaseDir: dir,
    user: "postgres",
    password: "local-only",
    port: 54399,
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
    onError: () => {},
  });
  await server.initialise();
  await server.start();
  const connect = async () => {
    const client = server.getPgClient();
    await client.connect();
    return client;
  };
  try {
    const setup = await connect();
    await setup.query(SUPABASE_STUB);
    for (const file of migrationFiles()) await setup.query(fs.readFileSync(file, "utf8"));

    const writers = await Promise.all(Array.from({ length: WRITERS }, connect));
    await Promise.all(
      writers.map(async (client) => {
        for (let i = 0; i < PER_WRITER; i += 1) {
          await client.query(
            `insert into complaints (citizen_name, phone, category_id, description, consent_at)
             select 'Synthetic', '9000000000', id, 'synthetic', now()
             from complaint_categories where slug = 'roads'`,
          );
        }
      }),
    );
    const { rows } = await setup.query(
      `select count(*)::int as total, count(distinct complaint_number)::int as unique_numbers,
         max(right(complaint_number, 6))::int as highest from complaints`,
    );
    const expected = WRITERS * PER_WRITER;
    const result = rows[0] as { total: number; unique_numbers: number; highest: number };
    if (
      result.total !== expected ||
      result.unique_numbers !== expected ||
      result.highest !== expected
    ) {
      throw new Error(`Numbering failed: ${JSON.stringify(result)}`);
    }
    console.log(
      `PASS numbering: ${expected} concurrent inserts, ${WRITERS} connections, unique, no gaps`,
    );

    // Two cases marked as duplicates of each other at the same moment: only one may win.
    await setup.query(
      "update complaints set status = 'under_review' where right(complaint_number, 6) in ('000001', '000002')",
    );
    const [a, b] = (
      await setup.query("select id from complaints order by complaint_number limit 2")
    ).rows as { id: string }[];
    const mark = async (client: (typeof writers)[number], id: string, other: string) => {
      await client.query("begin");
      try {
        await client.query(
          "update complaints set status = 'closed', closure_type = 'duplicate', closure_reason = 'r', duplicate_of = $2 where id = $1",
          [id, other],
        );
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    };
    const race = await Promise.allSettled([
      mark(writers[0]!, a!.id, b!.id),
      mark(writers[1]!, b!.id, a!.id),
    ]);
    const won = race.filter((r) => r.status === "fulfilled").length;
    if (won !== 1) throw new Error(`Duplicate race: ${won} of 2 succeeded`);
    console.log("PASS duplicates: one of two mutual duplicate closures was refused");

    await Promise.all([setup, ...writers].map((client) => client.end()));
  } finally {
    await server.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
