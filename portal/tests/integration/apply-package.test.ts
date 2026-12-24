import fs from "node:fs";
import { expect, it } from "vitest";

import { createDatabase, migrationFiles } from "../database/supabase-stub";

it("rejects active duplicates and applies Phase 13B twice on the earlier schema", async () => {
  const db = await createDatabase(
    migrationFiles().filter((file) => file < "supabase/migrations/20261226000200"),
  );
  try {
    const sql = fs.readFileSync("supabase/apply/phase13b_live.sql", "utf8");
    await db.exec(`
      insert into media (bucket_name, storage_path, original_filename, mime_type, file_size, sha256)
      select 'public-portfolio', path, path, 'image/webp', 100, repeat('a',64)
      from (values ('a.webp'), ('b.webp')) as files(path)
    `);
    await expect(db.exec(sql)).rejects.toThrow(/duplicate active media/i);
    await db.exec("rollback");
    await db.exec("update media set deleted_at = now() where storage_path = 'b.webp'");

    for (let pass = 0; pass < 2; pass++) {
      await db.exec(sql);
      const columns = await db.query(`
        select table_name || '.' || column_name as name, data_type,
          has_column_privilege('anon', 'public.' || table_name, column_name, 'SELECT') as readable
        from information_schema.columns where table_schema = 'public'
          and (table_name, column_name) in
            (('albums','category'), ('media','location_en'), ('media','location_kn'))
        order by name
      `);
      expect(columns.rows).toEqual(
        ["albums.category", "media.location_en", "media.location_kn"].map((name) => ({
          name,
          data_type: "text",
          readable: true,
        })),
      );
      const index = await db.query(`
        select indisunique, indisvalid from pg_index
        where indexrelid = 'public.media_active_bucket_sha256_uidx'::regclass
          and indrelid = 'public.media'::regclass and indpred is not null
      `);
      expect(index.rows).toEqual([{ indisunique: true, indisvalid: true }]);
      const rpc = await db.query(`
        select pronargs, proargnames[12] as category from pg_proc
        where pronamespace = 'public'::regnamespace and proname = 'save_album'
      `);
      expect(rpc.rows).toEqual([{ pronargs: 12, category: "p_category" }]);
    }
  } finally {
    await db.close();
  }
}, 60_000);
