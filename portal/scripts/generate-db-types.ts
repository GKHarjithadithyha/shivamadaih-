// Builds src/types/database.ts from the migrations applied to a disposable local Postgres.
// Replace with `supabase gen types typescript` once the schema is applied to a Supabase project.
import fs from "node:fs";

import { createDatabase, migrationFiles } from "../tests/database/supabase-stub";

const NUMBERS = ["int2", "int4", "int8", "float4", "float8", "numeric"];

function tsType(udt: string): string {
  if (udt === "bool") return "boolean";
  if (udt === "jsonb" || udt === "json") return "Json";
  if (NUMBERS.includes(udt)) return "number";
  return "string";
}

async function main() {
  const db = await createDatabase(migrationFiles());
  const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;

  const columns = await rows<{
    table_name: string;
    column_name: string;
    udt_name: string;
    nullable: boolean;
    optional: boolean;
  }>(`select table_name, column_name, udt_name, is_nullable = 'YES' as nullable,
        (is_nullable = 'YES' or column_default is not null or is_identity = 'YES') as optional
      from information_schema.columns where table_schema = 'public'
      order by table_name, ordinal_position`);

  const keys = await rows<{
    table_name: string;
    name: string;
    columns: string[];
    target: string;
    target_columns: string[];
    one_to_one: boolean;
  }>(`select t.relname as table_name, c.conname as name, f.relname as target,
        (select array_agg(a.attname::text order by k.i) from unnest(c.conkey) with ordinality k(n, i)
           join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.n) as columns,
        (select array_agg(a.attname::text order by k.i) from unnest(c.confkey) with ordinality k(n, i)
           join pg_attribute a on a.attrelid = c.confrelid and a.attnum = k.n) as target_columns,
        exists (select 1 from pg_index x where x.indrelid = c.conrelid and x.indisunique
           and x.indpred is null and x.indkey::int2[] @> c.conkey and x.indnkeyatts = cardinality(c.conkey)
        ) as one_to_one
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid join pg_class f on f.oid = c.confrelid
      join pg_namespace n on n.oid = t.relnamespace join pg_namespace fn on fn.oid = f.relnamespace
      where c.contype = 'f' and n.nspname = 'public' and fn.nspname = 'public'
      order by 1, 2`);

  const functions = await rows<{ name: string; args: string; returns: string }>(
    `select p.proname as name, pg_get_function_arguments(p.oid) as args,
       pg_get_function_result(p.oid) as returns
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' order by 1`,
  );

  const tables = [...new Set(columns.map((c) => c.table_name))].map((table) => {
    const own = columns.filter((c) => c.table_name === table);
    const field = (c: (typeof own)[number], optional: boolean) =>
      `${c.column_name}${optional ? "?" : ""}: ${tsType(c.udt_name)}${c.nullable ? " | null" : ""};`;
    const relationships = keys
      .filter((k) => k.table_name === table)
      .map(
        (k) =>
          `{ foreignKeyName: "${k.name}"; columns: ${JSON.stringify(k.columns)}; isOneToOne: ${k.one_to_one}; referencedRelation: "${k.target}"; referencedColumns: ${JSON.stringify(k.target_columns)} }`,
      );
    return `${table}: {
      Row: { ${own.map((c) => field(c, false)).join(" ")} };
      Insert: { ${own.map((c) => field(c, c.optional || c.column_name === "complaint_number")).join(" ")} };
      Update: { ${own.map((c) => field(c, true)).join(" ")} };
      Relationships: [${relationships.join(", ")}];
    };`;
  });

  const sqlToTs = (type: string): string => {
    if (type.startsWith("TABLE(")) {
      const fields = type
        .slice(6, -1)
        .split(", ")
        .map((column) => {
          const [name, ...rest] = column.split(" ");
          return `${name}: ${sqlToTs(rest.join(" "))};`;
        });
      return `{ ${fields.join(" ")} }[]`;
    }
    if (type.endsWith("[]")) return `${sqlToTs(type.slice(0, -2))}[]`;
    if (type.startsWith("SETOF ")) return `${sqlToTs(type.slice(6))}[]`;
    if (type === "boolean") return "boolean";
    if (["integer", "smallint", "bigint"].includes(type)) return "number";
    if (type === "jsonb") return "Json";
    if (type === "void") return "undefined";
    if (type === "posts" || type === "complaints")
      return `Database["public"]["Tables"]["${type}"]["Row"]`;
    return "string";
  };
  const routines = functions.map((f) => {
    const args = f.args
      .split(", ")
      .filter(Boolean)
      .map((arg) => {
        const [name, type] = arg.replace(/ DEFAULT .*/, "").split(" ");
        // SQL arguments have no NOT NULL, so null is always accepted by the signature.
        return `${name}${arg.includes("DEFAULT") ? "?" : ""}: ${sqlToTs(type!)} | null;`;
      });
    const input = args.length ? `{ ${args.join(" ")} }` : "Record<string, never>";
    return `${f.name}: { Args: ${input}; Returns: ${sqlToTs(f.returns)} };`;
  });

  fs.writeFileSync(
    "src/types/database.ts",
    `// PROVISIONAL: generated by scripts/generate-db-types.ts from local migrations, not from Supabase.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      ${tables.join("\n")}
    };
    Views: { [_ in never]: never };
    Functions: {
      ${routines.join("\n")}
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type TableName = keyof Database["public"]["Tables"];
export type Row<T extends TableName> = Database["public"]["Tables"][T]["Row"];
`,
  );
  await db.close();
  console.log(`database.ts: ${tables.length} tables, ${routines.length} functions`);
}

void main();
