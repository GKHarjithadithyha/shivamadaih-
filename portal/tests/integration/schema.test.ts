import fs from "node:fs";

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { createDatabase, migrationFiles } from "../database/supabase-stub";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const EDITOR = "00000000-0000-4000-8000-000000000002";
const OFFICER = "00000000-0000-4000-8000-000000000003";
const OFFICER_2 = "00000000-0000-4000-8000-000000000004";
const NOBODY = "00000000-0000-4000-8000-000000000005";

let db: PGlite;

type Role = "anon" | "authenticated" | "service_role";

/** Runs a query as an API role, the way PostgREST would. */
async function as<T = Record<string, unknown>>(
  role: Role,
  sql: string,
  params: unknown[] = [],
  uid = "",
): Promise<T[]> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec(`set role ${role}`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const admin = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  as<T>("authenticated", sql, p, ADMIN);
const editor = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  as<T>("authenticated", sql, p, EDITOR);
const officer = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  as<T>("authenticated", sql, p, OFFICER);
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
  (await db.query<T>(sql, p)).rows[0]!;

const newProject = async (title: string, status = "published") =>
  (
    await editor<{ id: string }>(
      `insert into posts (category, project_status, title_en, publication_status)
       values ('development_work', 'upcoming', $1, $2) returning id`,
      [title, status],
    )
  )[0]!.id;

const newMedia = async (name: string) =>
  (
    await editor<{ id: string }>(
      `insert into media (bucket_name, storage_path, original_filename, mime_type, file_size)
       values ('public-portfolio', $1, $1, 'image/webp', 100) returning id`,
      [name],
    )
  )[0]!.id;

const newComplaint = async (assignee: string | null = OFFICER) => {
  const [row] = await as<{ id: string; complaint_number: string }>(
    "service_role",
    `insert into complaints (citizen_name, phone, category_id, description, consent_at)
       select 'Synthetic Person', '9000000000', id, 'synthetic', now()
       from complaint_categories where slug = 'roads'
       returning id, complaint_number`,
  );
  if (assignee) await admin("select assign_complaint($1, null, $2)", [row!.id, assignee]);
  return row!;
};

beforeAll(async () => {
  db = await createDatabase(["supabase/complete_schema.sql"]);
  for (const [id, role] of [
    [ADMIN, "super_admin"],
    [EDITOR, "content_editor"],
    [OFFICER, "complaint_officer"],
    [OFFICER_2, "complaint_officer"],
    [NOBODY, null],
  ] as const) {
    await db.query("insert into auth.users (id) values ($1)", [id]);
    await db.query("insert into profiles (id, full_name) values ($1, 'Synthetic')", [id]);
    if (role) {
      await db.query(
        "insert into user_roles select $1::uuid, id from roles where name = $2::text",
        [id, role],
      );
    }
  }
}, 60_000);

describe("build and seed", () => {
  it("applies migrations one by one, and complete_schema.sql matches them", async () => {
    await (await createDatabase(migrationFiles())).close();
    // Git checks these files out with CRLF on Windows.
    const read = (file: string) => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    const consolidated = read("supabase/complete_schema.sql");
    for (const file of migrationFiles()) expect(consolidated).toContain(read(file));
  }, 60_000);

  it("enables RLS everywhere and seeds reference data idempotently", async () => {
    await db.exec(
      fs.readFileSync(
        migrationFiles().find((file) => file.endsWith("_baseline_data.sql"))!,
        "utf8",
      ),
    );
    expect(
      await one(`select count(*)::int as n from pg_class c join pg_namespace s on s.oid = relnamespace
                 where s.nspname = 'public' and relkind = 'r' and not relrowsecurity`),
    ).toEqual({ n: 0 });
    expect(
      await one(`select (select count(*)::int from roles) as roles,
        (select count(*)::int from complaint_categories where department_id is null) as categories,
        (select count(*)::int from departments) as departments`),
    ).toEqual({ roles: 3, categories: 13, departments: 0 });
  });

  it("passes every statement in verification.sql", async () => {
    await db.exec(fs.readFileSync("supabase/verification.sql", "utf8"));
  });
});

describe("public access", () => {
  it("sees published content only, never staff columns, complaints or staff", async () => {
    await newProject("Visible");
    await newProject("Hidden draft", "draft");
    const titles = await as("anon", "select title_en from posts");
    expect(titles).toEqual([{ title_en: "Visible" }]);
    for (const sql of [
      "select created_by from posts",
      "select * from complaints",
      "select * from complaint_media",
      "select * from complaint_notes",
      "select * from profiles",
      "select * from departments",
      "select * from audit_logs",
      "insert into tags (name_en, slug) values ('x', 'x')",
      "select complete_project(gen_random_uuid(), true)",
      "select get_complaint_for_citizen('RSM-2026-000001', '9000000000')",
      "select app_private.is_staff()",
    ]) {
      await expect(as("anon", sql), sql).rejects.toThrow(/permission denied/);
    }
    expect(await as("anon", "select slug from complaint_categories")).toHaveLength(13);
  });

  it("shows an image only while visible content uses it", async () => {
    const post = await newProject("With photo");
    const used = await newMedia("used.webp");
    await newMedia("unused.webp");
    await editor("insert into post_media (post_id, media_id) values ($1, $2)", [post, used]);
    expect(await as("anon", "select storage_path from media")).toEqual([
      { storage_path: "used.webp" },
    ]);
    await editor("update posts set publication_status = 'archived' where id = $1", [post]);
    expect(await as("anon", "select storage_path from media")).toEqual([]);
  });
});

describe("privilege escalation", () => {
  it("blocks self-assigned roles and access changes", async () => {
    for (const uid of [EDITOR, OFFICER, NOBODY]) {
      await expect(
        as("authenticated", "insert into user_roles (user_id, role_id) values ($1, 1)", [uid], uid),
      ).rejects.toThrow(/row-level security/);
    }
    await expect(
      editor("update profiles set is_active = false where id = $1", [EDITOR]),
    ).rejects.toThrow(/staff manager/);
    await editor("update profiles set full_name = 'Renamed' where id = $1", [EDITOR]);
    await expect(
      editor("insert into audit_logs (action, entity_type) values ('x', 'x')"),
    ).rejects.toThrow(/permission denied/);
    expect(await editor("select * from audit_logs")).toEqual([]);
    expect((await admin("select * from audit_logs")).length).toBeGreaterThan(0);
  });

  it("gives a signed-in non-staff user nothing", async () => {
    await expect(
      as("authenticated", "insert into tags (name_en, slug) values ('n', 'n')", [], NOBODY),
    ).rejects.toThrow(/row-level security/);
    expect(await as("authenticated", "select * from complaints", [], NOBODY)).toEqual([]);
  });
});

describe("media relationships", () => {
  it("handles multiple photographs, cover, reorder, reuse and safe removal", async () => {
    const [a, b] = [await newProject("A"), await newProject("B")];
    const [x, y] = [await newMedia("x.webp"), await newMedia("y.webp")];
    await editor(
      "insert into post_media (post_id, media_id, display_order) values ($1,$3,0), ($1,$4,1), ($2,$3,0)",
      [a, b, x, y],
    );
    await editor("update post_media set display_order = 1 - display_order where post_id = $1", [a]);
    await editor("update posts set cover_image_id = $2 where id = $1", [a, x]);
    await expect(
      editor("update posts set cover_image_id = $2 where id = $1", [b, y]),
    ).rejects.toThrow(/foreign key/);
    await expect(editor("delete from media where id = $1", [x])).rejects.toThrow(/foreign key/);
    await expect(editor("update media set deleted_at = now() where id = $1", [x])).rejects.toThrow(
      /still in use/,
    );
    await editor("delete from post_media where post_id = $1 and media_id = $2", [a, x]);
    expect(await one("select cover_image_id from posts where id = $1", [a])).toEqual({
      cover_image_id: null,
    });
    expect(await one("select count(*)::int as n from post_media where media_id = $1", [x])).toEqual(
      {
        n: 1,
      },
    );
  });

  it("rejects private evidence buckets and duplicate paths", async () => {
    await expect(
      editor(`insert into media (bucket_name, storage_path, original_filename, mime_type, file_size)
              values ('complaint-evidence', 'e', 'e', 'image/jpeg', 1)`),
    ).rejects.toThrow(/check constraint/);
    await newMedia("dup.webp");
    await expect(newMedia("dup.webp")).rejects.toThrow(/duplicate key/);
  });
});

describe("complete_project", () => {
  it("publishes or drafts the same record, keeps content, audits, and runs once", async () => {
    const published = await newProject("Road");
    const drafted = await newProject("Park");
    await editor("insert into tags (name_en, slug) values ('Road', 'road') on conflict do nothing");
    await editor("insert into post_tags select $1, id from tags where slug = 'road'", [published]);
    const before = (await one<{ n: number }>("select count(*)::int as n from posts")).n;

    await editor("select complete_project($1, true)", [published]);
    await editor("select complete_project($1, false)", [drafted]);

    expect((await one<{ n: number }>("select count(*)::int as n from posts")).n).toBe(before);
    const rows = await db.query(
      `select title_en, project_status, publication_status, completed_at is not null as done
       from posts where id in ($1, $2) order by title_en desc`,
      [published, drafted],
    );
    expect(rows.rows).toEqual([
      {
        title_en: "Road",
        project_status: "completed",
        publication_status: "published",
        done: true,
      },
      { title_en: "Park", project_status: "completed", publication_status: "draft", done: true },
    ]);
    expect(
      await one("select count(*)::int as n from post_tags where post_id = $1", [published]),
    ).toEqual({ n: 1 });
    expect(
      await one("select count(*)::int as n from audit_logs where action = 'project.completed'"),
    ).toEqual({ n: 2 });
    await expect(editor("select complete_project($1, true)", [published])).rejects.toThrow(
      /upcoming or in-progress/,
    );
    await expect(officer("select complete_project($1, true)", [drafted])).rejects.toThrow(
      /Not authorised/,
    );
    await expect(editor("select complete_project(gen_random_uuid(), true)")).rejects.toThrow(
      /not found/,
    );
  });

  it("rejects project status on non-development posts", async () => {
    await expect(
      editor(`insert into posts (category, project_status, title_en)
              values ('public_meeting', 'upcoming', 'm')`),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("complaints", () => {
  it("numbers uniquely and writes initial history", async () => {
    const [a, b] = [await newComplaint(), await newComplaint()];
    expect(a.complaint_number).toMatch(/^RSM-\d{4}-\d{6}$/);
    expect(Number(b.complaint_number.slice(-6))).toBe(Number(a.complaint_number.slice(-6)) + 1);
    expect(
      await officer("select new_status from complaint_history where complaint_id = $1", [a.id]),
    ).toEqual([{ new_status: "received" }]);
  });

  it("enforces transitions, timestamps, reopening and citizen lookup", async () => {
    const c = await newComplaint();
    const move = (status: string) =>
      officer("select update_complaint_status($1, $2, 'note')", [c.id, status]);
    await expect(move("resolved")).rejects.toThrow(/Invalid status transition/);
    await move("under_review");
    await expect(move("forwarded")).rejects.toThrow(/department is required/);
    await expect(
      officer("update complaints set status = 'resolved' where id = $1", [c.id]),
    ).rejects.toThrow(/permission denied/);
    await move("in_progress");
    await move("resolved");
    expect(
      await one("select resolved_at is not null as r from complaints where id = $1", [c.id]),
    ).toEqual({ r: true });

    const lookup = (phone: string) =>
      as<{ r: unknown }>("service_role", "select get_complaint_for_citizen($1, $2) as r", [
        c.complaint_number,
        phone,
      ]);
    expect((await lookup("9111111111"))[0]!.r).toBeNull();
    expect(JSON.stringify((await lookup("9000000000"))[0]!.r)).not.toContain("Synthetic Person");

    await as("service_role", "select reopen_complaint_for_citizen($1, '9000000000', 'again')", [
      c.complaint_number,
    ]);
    expect(await one("select status, resolved_at from complaints where id = $1", [c.id])).toEqual({
      status: "reopened",
      resolved_at: null,
    });
  });

  it("takes an unassigned complaint through every simplified step", async () => {
    const c = await newComplaint(null);
    const steps = ["under_review", "in_progress", "action_taken", "resolved"];
    for (const step of steps) {
      await admin("select update_complaint_status($1, $2, $3, $4)", [
        c.id,
        step,
        `en ${step}`,
        `kn ${step}`,
      ]);
    }
    expect(
      await one(
        `select status, assigned_to, department_id, resolved_at is not null as resolved
         from complaints where id = $1`,
        [c.id],
      ),
    ).toEqual({ status: "resolved", assigned_to: null, department_id: null, resolved: true });

    const [citizen] = await as<{ view: { status: string; timeline: Record<string, string>[] } }>(
      "service_role",
      "select get_complaint_for_citizen($1, '9000000000') as view",
      [c.complaint_number],
    );
    expect(citizen!.view.status).toBe("resolved");
    expect(citizen!.view.timeline.every((entry) => entry.at)).toBe(true);
    // Every step ran in its own transaction, so the times are in order.
    expect(
      citizen!.view.timeline.map(({ status, remarks, remarks_kn }) => [
        status,
        remarks,
        remarks_kn,
      ]),
    ).toEqual([
      ["received", null, null],
      ...steps.map((step) => [step, `en ${step}`, `kn ${step}`]),
    ]);
    expect(
      await one(
        `select count(*)::int as n from audit_logs
         where entity_id = $1 and action = 'complaint.status_changed' and actor_id = $2`,
        [c.id, ADMIN],
      ),
    ).toEqual({ n: 4 });
    for (const run of [officer, editor]) {
      await expect(run("select update_complaint_status($1, 'reopened')", [c.id])).rejects.toThrow(
        /Not authorised/,
      );
    }
  });

  it("keeps older statuses and lets them continue into the simplified steps", async () => {
    const paths = {
      forwarded: ["forwarded"],
      acknowledged: ["forwarded", "acknowledged"],
      assigned: ["assigned"],
      reopened: ["resolved", "reopened"],
    };
    const [department] = await admin<{ id: string }>(
      "insert into departments (name_en) values ('Synthetic department') returning id",
    );
    for (const [status, path] of Object.entries(paths)) {
      const c = await newComplaint();
      await admin("select assign_complaint($1, $2, $3)", [c.id, department!.id, OFFICER]);
      for (const step of ["under_review", ...path, "in_progress", "action_taken", "resolved"]) {
        await officer("select update_complaint_status($1, $2)", [c.id, step]);
      }
      const history = await officer<{ new_status: string }>(
        "select new_status from complaint_history where complaint_id = $1",
        [c.id],
      );
      expect(history.map((entry) => entry.new_status)).toContain(status);
      expect(await one("select status, assigned_to from complaints where id = $1", [c.id])).toEqual(
        { status: "resolved", assigned_to: OFFICER },
      );
    }
    await db.query("update complaints set department_id = null where department_id = $1", [
      department!.id,
    ]);
  });

  it("isolates assigned cases, notes and evidence", async () => {
    const c = await newComplaint();
    await officer("insert into complaint_notes (complaint_id, note) values ($1, 'internal')", [
      c.id,
    ]);
    const other = (sql: string) => as("authenticated", sql, [c.id], OFFICER_2);
    expect(await other("select * from complaints where id = $1")).toEqual([]);
    expect(await other("select * from complaint_notes where complaint_id = $1")).toEqual([]);
    await expect(other("select update_complaint_status($1, 'under_review')")).rejects.toThrow(
      /Not authorised/,
    );
    expect(await editor("select * from complaints")).toEqual([]);
    expect(await editor("select * from complaint_notes")).toEqual([]);
    expect(await admin("select id from complaints where id = $1", [c.id])).toHaveLength(1);
    expect(
      await one("select count(*)::int as n from complaint_assignments where complaint_id = $1", [
        c.id,
      ]),
    ).toEqual({ n: 1 });
    await expect(
      officer(
        `insert into complaint_media (complaint_id, bucket_name, storage_path, media_type, uploaded_by)
         values ($1, 'complaint-evidence', 'p', 'complaint_evidence', $2)`,
        [c.id, OFFICER],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("keeps a public story private until approved", async () => {
    const c = await newComplaint();
    for (const s of ["under_review", "resolved"]) {
      await officer("select update_complaint_status($1, $2)", [c.id, s]);
    }
    const [story] = await officer<{ id: string }>(
      "select create_public_story($1, 'Fixed', null, 'd', null) as id",
      [c.id],
    );
    await expect(
      editor("update posts set publication_status = 'published' where id = $1", [story!.id]),
    ).rejects.toThrow(/not been approved/);
    await expect(officer("select approve_public_story($1)", [story!.id])).rejects.toThrow(
      /Not authorised/,
    );
    await admin("select approve_public_story($1)", [story!.id]);
    expect(await as("anon", "select title_en from posts where id = $1", [story!.id])).toEqual([
      { title_en: "Fixed" },
    ]);
  });
});

describe("restricted unassigned queue", () => {
  it("exposes no personal details before assignment", async () => {
    const c = await newComplaint(null);
    const rows = await officer<Record<string, unknown>>(
      "select * from get_unassigned_complaint_queue()",
    );
    const row = rows.find((r) => r.id === c.id)!;
    expect(Object.keys(row).sort()).toEqual([
      "category_id",
      "complaint_number",
      "created_at",
      "department_id",
      "id",
      "priority",
      "status",
    ]);
    for (const table of ["complaints", "complaint_media", "complaint_history", "complaint_notes"]) {
      const column = table === "complaints" ? "id" : "complaint_id";
      expect(await officer(`select * from ${table} where ${column} = $1`, [c.id])).toEqual([]);
    }
    await expect(officer("select assign_complaint($1, null, $2)", [c.id, OFFICER])).rejects.toThrow(
      /Not authorised/,
    );
    expect(await editor("select * from get_unassigned_complaint_queue()")).toEqual([]);
    await expect(as("anon", "select * from get_unassigned_complaint_queue()")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("blocks an officer from another officer's case", async () => {
    const c = await newComplaint(OFFICER_2);
    await officer("update complaints set priority = 'urgent' where id = $1", [c.id]);
    expect(await one("select priority from complaints where id = $1", [c.id])).toEqual({
      priority: "normal",
    });
    for (const sql of [
      "select update_complaint_status($1, 'under_review')",
      "select close_complaint($1, 'spam', 'x')",
      "select assign_complaint($1, null, null)",
      "select create_public_story($1, 't', null, 'd', null)",
    ]) {
      await expect(officer(sql, [c.id]), sql).rejects.toThrow(/Not authorised/);
    }
  });
});

describe("closing as spam or duplicate", () => {
  const underReview = async () => {
    const c = await newComplaint();
    await officer("select update_complaint_status($1, 'under_review')", [c.id]);
    return c;
  };
  const close = (
    id: string,
    type: string | null,
    reason: string | null,
    dup: string | null = null,
  ) => officer("select close_complaint($1, $2, $3, $4)", [id, type, reason, dup]);

  it("requires a type and reason and validates the duplicate reference", async () => {
    const [original, copy] = [await underReview(), await underReview()];
    await expect(
      officer("select update_complaint_status($1, 'closed')", [copy.id]),
    ).rejects.toThrow(/type and reason/);
    await expect(close(copy.id, "spam", "  ")).rejects.toThrow(/type and reason/);
    await expect(close(copy.id, null, "r")).rejects.toThrow(/type and reason/);
    await expect(close(copy.id, "duplicate", "r")).rejects.toThrow(/Invalid duplicate/);
    await expect(close(copy.id, "duplicate", "r", "RSM-1999-000001")).rejects.toThrow(
      /Invalid duplicate/,
    );
    await expect(close(copy.id, "duplicate", "r", copy.complaint_number)).rejects.toThrow(
      /Invalid duplicate/,
    );
    await expect(close(copy.id, "spam", "r", original.complaint_number)).rejects.toThrow(
      /only valid/,
    );

    await close(copy.id, "duplicate", "Same pothole", original.complaint_number);
    expect(
      await one(
        `select closure_type, closure_reason, closed_by, closed_at is not null as at,
           duplicate_of from complaints where id = $1`,
        [copy.id],
      ),
    ).toEqual({
      closure_type: "duplicate",
      closure_reason: "Same pothole",
      closed_by: OFFICER,
      at: true,
      duplicate_of: original.id,
    });
    expect(
      await one(
        `select internal_reason, changed_by, previous_status from complaint_history
         where complaint_id = $1 and new_status = 'closed'`,
        [copy.id],
      ),
    ).toEqual({
      internal_reason: "Same pothole",
      changed_by: OFFICER,
      previous_status: "under_review",
    });
    // No chains, and no marking an original that others point to.
    const third = await underReview();
    await expect(close(third.id, "duplicate", "r", copy.complaint_number)).rejects.toThrow(
      /Invalid duplicate/,
    );
    await expect(close(original.id, "duplicate", "r", third.complaint_number)).rejects.toThrow(
      /Invalid duplicate/,
    );

    const [citizen] = await as<{ view: unknown; reopened: boolean }>(
      "service_role",
      `select get_complaint_for_citizen($1, '9000000000') as view,
         reopen_complaint_for_citizen($1, '9000000000', 'x') as reopened`,
      [copy.complaint_number],
    );
    expect(JSON.stringify(citizen!.view)).not.toContain("Same pothole");
    expect(citizen!.reopened).toBe(false);

    await officer("select update_complaint_status($1, 'reopened')", [copy.id]);
    expect(
      await one("select closure_type, duplicate_of from complaints where id = $1", [copy.id]),
    ).toEqual({ closure_type: null, duplicate_of: null });
    expect(
      await one(
        "select count(*)::int as n from complaint_history where complaint_id = $1 and internal_reason is not null",
        [copy.id],
      ),
    ).toEqual({ n: 1 });
  });
});

describe("super admin only", () => {
  it("keeps settings and story approval closed even if the permission is re-granted", async () => {
    await db.exec(`insert into role_permissions select r.id, p.id from roles r, permissions p
      where r.name = 'content_editor' and p.permission_key in ('settings.manage', 'stories.approve')`);
    await editor("update site_settings set contact_phone = '1'");
    expect(await one("select contact_phone from site_settings")).toEqual({ contact_phone: null });
    await expect(editor("select approve_public_story(gen_random_uuid())")).rejects.toThrow(
      /Not authorised/,
    );
    await admin("update site_settings set contact_phone = '2'");
    expect(await one("select contact_phone from site_settings")).toEqual({ contact_phone: "2" });
  });

  it("withdraws story approval when someone else changes text or photographs", async () => {
    const c = await newComplaint();
    for (const s of ["under_review", "resolved"]) {
      await officer("select update_complaint_status($1, $2)", [c.id, s]);
    }
    const [story] = await officer<{ id: string }>(
      "select create_public_story($1, 'Story', null, 'd', null) as id",
      [c.id],
    );
    const state = () =>
      one(
        `select p.publication_status as status, cp.approved_at is not null as approved
         from posts p join complaint_publications cp on cp.post_id = p.id where p.id = $1`,
        [story!.id],
      );
    await admin("select approve_public_story($1)", [story!.id]);
    await editor("update posts set title_en = 'Changed' where id = $1", [story!.id]);
    expect(await state()).toEqual({ status: "draft", approved: false });

    await admin("select approve_public_story($1)", [story!.id]);
    const photo = await newMedia("story.webp");
    await editor("insert into post_media (post_id, media_id) values ($1, $2)", [story!.id, photo]);
    expect(await state()).toEqual({ status: "draft", approved: false });
    await expect(
      editor("update media set storage_path = 'other.webp' where id = $1", [photo]),
    ).rejects.toThrow(/cannot be changed/);
  });
});

describe("storage policies", () => {
  const add = "insert into storage.objects (bucket_id, name) values ($1, $2)";

  it("limits uploads, reads and deletions", async () => {
    const [mine, theirs] = [await newComplaint(OFFICER), await newComplaint(OFFICER_2)];
    const unassigned = await newComplaint(null);
    for (const c of [mine, theirs, unassigned]) {
      await db.query(add, ["complaint-evidence", `${c.id}/a.webp`]);
    }
    expect(
      await officer("select name from storage.objects where bucket_id = 'complaint-evidence'"),
    ).toContainEqual({ name: `${mine.id}/a.webp` });
    for (const c of [theirs, unassigned]) {
      expect(
        await officer("select 1 from storage.objects where name = $1", [`${c.id}/a.webp`]),
      ).toEqual([]);
    }
    expect(
      await editor("select 1 from storage.objects where bucket_id = 'complaint-evidence'"),
    ).toEqual([]);
    expect(await as("anon", "select * from storage.objects")).toEqual([]);
    await expect(as("anon", add, ["public-portfolio", "x"])).rejects.toThrow(/row-level security/);
    await expect(officer(add, ["public-portfolio", "x"])).rejects.toThrow(/row-level security/);
    await expect(officer(add, ["complaint-evidence", `${mine.id}/b.webp`])).rejects.toThrow(
      /row-level security/,
    );
    await expect(officer(add, ["resolution-evidence", `${theirs.id}/b.webp`])).rejects.toThrow(
      /row-level security/,
    );
    await officer(add, ["resolution-evidence", `${mine.id}/b.webp`]);
    await officer("delete from storage.objects where name = $1", [`${mine.id}/a.webp`]);
    await officer("update storage.objects set name = 'z' where name = $1", [`${mine.id}/a.webp`]);
    expect(
      await one("select count(*)::int as n from storage.objects where name = $1", [
        `${mine.id}/a.webp`,
      ]),
    ).toEqual({ n: 1 });

    await editor(add, ["public-portfolio", "kept.webp"]);
    await editor(add, ["public-portfolio", "orphan.webp"]);
    await newMedia("kept.webp");
    await editor("delete from storage.objects where bucket_id = 'public-portfolio'");
    expect(
      await db
        .query("select name from storage.objects where bucket_id = 'public-portfolio'")
        .then((r) => r.rows),
    ).toEqual([{ name: "kept.webp" }]);
  });
});

describe("save_post", () => {
  type Saved = { id: string; updated_at: string };
  const save = async (
    run: typeof editor,
    post: {
      id?: string | null;
      title: string;
      status?: string;
      project?: string;
      media?: string[];
      cover?: string | null;
      tags?: string[];
      expected?: string | null;
      complete?: boolean | null;
    },
  ) => {
    const [row] = await run<{ id: string }>(
      `select save_post($1, 'development_work', $2, $3, null, 'Text', null, $4, false,
         $5::uuid[], $6, $7::uuid[], null, $8::timestamptz, $9) as id`,
      [
        post.id ?? null,
        post.project ?? "upcoming",
        post.title,
        post.status ?? "draft",
        post.media ?? [],
        post.cover ?? null,
        post.tags ?? [],
        post.expected ?? null,
        post.complete ?? null,
      ],
    );
    return one<Saved>("select id, updated_at::text from posts where id = $1", [row!.id]);
  };
  const photos = async (id: string) =>
    (
      await db.query<{ media_id: string }>(
        "select media_id from post_media where post_id = $1 order by display_order",
        [id],
      )
    ).rows.map((row) => row.media_id);

  it("saves, reorders, swaps the cover and removes photographs without deleting them", async () => {
    const [a, b, c] = [await newMedia("s-a"), await newMedia("s-b"), await newMedia("s-c")];
    const tag = (
      await editor<{ id: string }>(
        "insert into tags (name_en, slug) values ('T', 't') returning id",
      )
    )[0]!.id;
    const post = await save(editor, { title: "New", media: [a, b], cover: a, tags: [tag] });
    expect(await photos(post.id)).toEqual([a, b]);

    await save(editor, {
      id: post.id,
      title: "Changed",
      media: [c, b],
      cover: c,
      expected: post.updated_at,
    });
    expect(await photos(post.id)).toEqual([c, b]);
    expect(
      await one(
        `select title_en, cover_image_id, (select count(*)::int from post_tags where post_id = p.id) as tags
         from posts p where id = $1`,
        [post.id],
      ),
    ).toEqual({ title_en: "Changed", cover_image_id: c, tags: 0 });
    expect(await one("select count(*)::int as n from media where id = $1", [a])).toEqual({ n: 1 });
  });

  it("refuses to overwrite someone else's change", async () => {
    const post = await save(editor, { title: "Shared" });
    await save(admin, { id: post.id, title: "First", expected: post.updated_at });
    await expect(
      save(editor, { id: post.id, title: "Second", expected: post.updated_at }),
    ).rejects.toThrow(/Someone else changed/);
  });

  it("completes a project once, keeping its content, and rolls back completely on failure", async () => {
    const photo = await newMedia("s-finished");
    const post = await save(editor, { title: "Bridge" });
    const done = await save(editor, {
      id: post.id,
      title: "Bridge finished",
      media: [photo],
      cover: photo,
      expected: post.updated_at,
      complete: true,
    });
    expect(done.id).toBe(post.id);
    expect(
      await one(
        "select title_en, project_status, publication_status, cover_image_id from posts where id = $1",
        [post.id],
      ),
    ).toEqual({
      title_en: "Bridge finished",
      project_status: "completed",
      publication_status: "published",
      cover_image_id: photo,
    });
    await expect(
      save(editor, {
        id: post.id,
        title: "Again",
        project: "completed",
        expected: done.updated_at,
        complete: true,
      }),
    ).rejects.toThrow(/can be completed/);
    expect(await one("select title_en from posts where id = $1", [post.id])).toEqual({
      title_en: "Bridge finished",
    });
  });

  it("is closed to visitors and complaint officers", async () => {
    await expect(save(officer, { title: "No" })).rejects.toThrow(/row-level security/);
    await expect(
      as(
        "anon",
        "select save_post(null,'public_meeting',null,'x',null,null,null,'draft',false,null,null,null)",
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("public complaint form and tracking", () => {
  const service = <T = Record<string, unknown>>(sql: string, p: unknown[] = []) =>
    as<T>("service_role", sql, p);
  const start = async (id: string, number: string, phone = "9000000000") =>
    (
      await service<{ ok: boolean }>("select create_tracking_challenge($1, $2, $3, 'code') as ok", [
        id,
        number,
        phone,
      ])
    )[0]!.ok;
  const verify = async (id: string, code: string | null, session: string) =>
    (
      await service<{ ok: boolean }>("select verify_tracking_challenge($1, $2, $3) as ok", [
        id,
        code,
        session,
      ])
    )[0]!.ok;
  const challenge = async () => {
    const id = crypto.randomUUID();
    const complaint = await newComplaint();
    expect(await start(id, complaint.complaint_number)).toBe(true);
    return { id, complaint };
  };

  it("keeps the tracking functions and tables away from visitors and staff", async () => {
    for (const call of [
      "consume_rate_limit('k', 1, 60)",
      "create_tracking_challenge(gen_random_uuid(), 'x', 'x', 'x')",
      "verify_tracking_challenge(gen_random_uuid(), 'x', 'x')",
      "get_tracking_session('x')",
    ]) {
      await expect(as("anon", `select ${call}`)).rejects.toThrow(/permission denied/);
      await expect(admin(`select ${call}`)).rejects.toThrow(/permission denied/);
    }
    for (const table of ["rate_limits", "tracking_challenges"]) {
      await expect(service(`select * from app_private.${table}`)).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  it("shows visitors only the names of active departments", async () => {
    await admin(`insert into departments (name_en, office_contact, is_active)
                 values ('Public Works', 'Private contact', true), ('Retired', null, false)`);
    const rows = await as("anon", "select * from get_public_departments()");
    expect(rows).toContainEqual({ id: expect.any(String), name_en: "Public Works", name_kn: null });
    expect(rows).not.toContainEqual(expect.objectContaining({ name_en: "Retired" }));
  });

  it("counts requests per key and starts again after the window", async () => {
    const use = async (key: string) =>
      (await service<{ ok: boolean }>("select consume_rate_limit($1, 2, 60) as ok", [key]))[0]!.ok;
    expect([await use("a"), await use("a"), await use("a"), await use("b")]).toEqual([
      true,
      true,
      false,
      true,
    ]);
    await db.exec("update app_private.rate_limits set resets_at = now() - interval '1 second'");
    expect(await use("a")).toBe(true);
  });

  it("opens a session once, for the right number, mobile and code", async () => {
    const { id, complaint } = await challenge();
    expect(await start(crypto.randomUUID(), complaint.complaint_number, "9000000009")).toBe(false);
    expect(await start(crypto.randomUUID(), "RSM-2026-999999")).toBe(false);
    expect(await verify(id, "wrong", "s1")).toBe(false);
    expect(await verify(id, "code", "s1")).toBe(true);
    expect(await verify(id, "code", "s2")).toBe(false);
    expect(await service("select complaint_id from get_tracking_session('s1')")).toEqual([
      { complaint_id: complaint.id },
    ]);
    expect(await service("select * from get_tracking_session('s2')")).toEqual([]);
    await db.exec(
      "update app_private.tracking_challenges set session_expires_at = now() where session_hash = 's1'",
    );
    expect(await service("select * from get_tracking_session('s1')")).toEqual([]);
  });

  it("stops after five wrong tries, after five minutes and on a missing code", async () => {
    const { id } = await challenge();
    for (let i = 0; i < 5; i++) expect(await verify(id, "wrong", "s3")).toBe(false);
    expect(await verify(id, "code", "s3")).toBe(false);
    expect(await verify(id, null, "s3")).toBe(false);
    const late = await challenge();
    await db.query("update app_private.tracking_challenges set expires_at = now() where id = $1", [
      late.id,
    ]);
    expect(await verify(late.id, "code", "s4")).toBe(false);
  });

  it("creates at most five codes an hour for one complaint", async () => {
    const { complaint } = await challenge();
    const more = [];
    for (let i = 0; i < 5; i++) {
      more.push(await start(crypto.randomUUID(), complaint.complaint_number));
    }
    expect(more).toEqual([true, true, true, true, false]);
  });

  it("lists a story only while it is approved and published", async () => {
    const complaint = await newComplaint();
    const post = await newProject("Story", "published");
    await db.query("insert into complaint_publications (complaint_id, post_id) values ($1, $2)", [
      complaint.id,
      post,
    ]);
    const listed = async () =>
      (await as<{ id: string }>("anon", "select get_public_story_ids() as id")).some(
        (row) => row.id === post,
      );
    expect(await listed()).toBe(false);
    await db.query(
      "update complaint_publications set approved_at = now(), approved_by = $2 where post_id = $1",
      [post, ADMIN],
    );
    expect(await listed()).toBe(true);
    await db.query("update posts set publication_status = 'archived' where id = $1", [post]);
    expect(await listed()).toBe(false);
  });
});

describe("Phase 06", () => {
  it("keeps a single defaulted status RPC with authenticated execution only", async () => {
    const result = await db.query(`select pronargs, pronargdefaults,
      has_function_privilege('authenticated',oid,'execute') as staff,
      has_function_privilege('anon',oid,'execute') as anon,
      has_function_privilege('service_role',oid,'execute') as service
      from pg_proc where pronamespace='public'::regnamespace
      and proname='update_complaint_status'`);
    expect(result.rows).toEqual([
      { pronargs: 4, pronargdefaults: 2, staff: true, anon: false, service: false },
    ]);
  });
  it("records both remarks together and clears the Kannada remark on legacy calls", async () => {
    const c = await newComplaint();
    await officer("select update_complaint_status($1,'under_review','Review','Kannada note')", [
      c.id,
    ]);
    await officer("select update_complaint_status($1,'in_progress','Work')", [c.id]);
    expect(
      await officer(
        "select public_remarks,public_remarks_kn from complaint_history where complaint_id=$1 and previous_status is not null order by new_status",
        [c.id],
      ),
    ).toEqual([
      { public_remarks: "Work", public_remarks_kn: null },
      { public_remarks: "Review", public_remarks_kn: "Kannada note" },
    ]);
  });
  it("keeps pre-upgrade published content and its photo visible", async () => {
    const files = migrationFiles();
    const split = files.findIndex((file) => file.includes("20261225000100"));
    const local = await createDatabase(files.slice(0, split));
    try {
      await local.exec(`
        insert into media(bucket_name,storage_path,original_filename,mime_type,file_size)
          values ('public-portfolio','old.webp','old.webp','image/webp',10);
        insert into posts(category,project_status,title_en,publication_status)
          values ('development_work','completed','Old','published');
        insert into post_media(post_id,media_id) select p.id,m.id from posts p cross join media m;
        insert into publications(title_en,publication_status) values ('Book','published');
      `);
      for (const file of files.slice(split)) await local.exec(fs.readFileSync(file, "utf8"));
      await local.exec("set role anon");
      const result = await local.query(`select p.title_en,m.storage_path,b.language,b.allow_download
        from posts p join post_media pm on pm.post_id=p.id join media m on m.id=pm.media_id
        cross join publications b`);
      expect(result.rows).toEqual([
        { title_en: "Old", storage_path: "old.webp", language: "kn", allow_download: true },
      ]);
    } finally {
      await local.close();
    }
  }, 60_000);

  it("counts each media slot and rejects invalid review metadata", async () => {
    const id = await newMedia("slots.webp");
    await expect(
      officer("update media set approval_status='rejected' where id=$1 returning id", [id]),
    ).resolves.toEqual([]);
    for (const column of ["category", "sha256", "perceptual_hash", "approval_status"]) {
      await expect(
        editor("update media set " + column + "='invalid' where id=$1", [id]),
      ).rejects.toThrow(/check constraint/);
    }
    await editor("insert into post_media(post_id,media_id) values ($1,$2)", [
      await newProject("Slots"),
      id,
    ]);
    await editor(
      "insert into news(category,title_en,news_date,cover_image_id) values ('video','Film',current_date,$1)",
      [id],
    );
    await editor("insert into publications(title_en,cover_media_id) values ('Print',$1)", [id]);
    await editor("insert into hero_sections(media_id) values ($1)", [id]);
    await editor("insert into about_sections(personal_media_id,son_media_id) values ($1,$1)", [id]);
    await admin("update site_settings set logo_media_id=$1,footer_logo_media_id=$1", [id]);
    expect(await editor("select * from media_usage() where media_id=$1", [id])).toEqual([
      {
        media_id: id,
        post_media: 1,
        album_media: 0,
        news_covers: 1,
        publication_covers: 1,
        hero: 1,
        about: 2,
        site_logos: 2,
        total: 8,
      },
    ]);
  });

  it("saves albums atomically and filters attachments by approval", async () => {
    const a = await newMedia("album-a.webp"),
      b = await newMedia("album-b.webp");
    const save =
      "select save_album($1,'Tour',null,null,null,current_date,'published',$2,$3,$4) as id";
    const args = [null, [b, a], a, null];
    await expect(officer(save, args)).rejects.toThrow(/row-level security/);
    await expect(as("anon", save, args)).rejects.toThrow(/permission denied/);
    const id = (await editor(save, args))[0]!.id;
    const photos = () =>
      as("anon", "select media_id from album_media where album_id=$1 order by display_order", [id]);
    expect(await photos()).toEqual([{ media_id: b }, { media_id: a }]);
    const stamp = (await one("select updated_at::text as t from albums where id=$1", [id])).t;
    await expect(editor(save, [id, [b], a, stamp])).rejects.toThrow(/foreign key/);
    expect(await photos()).toHaveLength(2);
    await expect(editor(save, [id, [b], b, null])).rejects.toThrow(/Someone else/);
    await expect(editor("update media set deleted_at=now() where id=$1", [a])).rejects.toThrow(
      /still in use/,
    );
    expect(await officer("delete from album_media where album_id=$1 returning id", [id])).toEqual(
      [],
    );
    await editor("update media set approval_status='pending' where id=$1", [a]);
    expect(await photos()).toEqual([{ media_id: b }]);
    expect(await as("anon", "select id from media where id=$1", [a])).toEqual([]);
    expect(
      await editor("select album_media,total from media_usage() where media_id=$1", [b]),
    ).toEqual([{ album_media: 1, total: 1 }]);
    await expect(officer("select * from media_usage()")).rejects.toThrow(/permission/);
    await expect(as("anon", "select * from media_usage()")).rejects.toThrow(/permission denied/);
    await editor(save, [id, [b], b, stamp]);
    await editor("delete from album_media where album_id=$1", [id]);
    expect(await as("anon", "select cover_image_id from albums where id=$1", [id])).toEqual([
      { cover_image_id: null },
    ]);
    await editor("update albums set deleted_at=now() where id=$1", [id]);
    expect(await as("anon", "select id from albums where id=$1", [id])).toEqual([]);
  });

  it("saves an album's section and shows photo places only for published albums", async () => {
    const photo = await newMedia("strip.webp");
    await editor("update media set location_en='Ward 7', location_kn='ವಾರ್ಡ್ 7' where id=$1", [
      photo,
    ]);
    const save = (status: string, category: string | null) =>
      editor("select save_album(null,'Strip',null,null,null,null,$1,$2,$3,p_category=>$4) as id", [
        status,
        [photo],
        photo,
        category,
      ]);
    const draft = (await save("draft", "public_meeting"))[0]!.id;
    expect(await as("anon", "select location_en from media where id=$1", [photo])).toEqual([]);
    const live = (await save("published", "public_meeting"))[0]!.id;
    expect(await as("anon", "select category from albums where id=$1", [live])).toEqual([
      { category: "public_meeting" },
    ]);
    expect(
      await as("anon", "select location_en, location_kn from media where id=$1", [photo]),
    ).toEqual([{ location_en: "Ward 7", location_kn: "ವಾರ್ಡ್ 7" }]);
    await expect(save("draft", "party")).rejects.toThrow(/check constraint/);
    await editor("update albums set deleted_at=now() where id = any($1)", [[draft, live]]);
  });

  it("limits news writes and public cover visibility", async () => {
    const photo = await newMedia("press.webp");
    const sql =
      "insert into news(category,title_en,news_date,source_url,cover_image_id) values ('video','News',current_date,$1,$2) returning id";
    const args = ["https://example.org", photo];
    await expect(officer(sql, args)).rejects.toThrow(/row-level security/);
    await expect(editor(sql, ["javascript:x", photo])).rejects.toThrow(/check constraint/);
    const row = (await editor(sql, args))[0]!;
    const read = () => as("anon", "select id from news where id=$1", [row.id]);
    expect(await read()).toEqual([]);
    await editor("update news set publication_status='published' where id=$1", [row.id]);
    expect(await read()).toEqual([row]);
    expect(await as("anon", "select id from media where id=$1", [photo])).toHaveLength(1);
    await editor("update media set approval_status='rejected' where id=$1", [photo]);
    expect(await as("anon", "select id from media where id=$1", [photo])).toEqual([]);
    await editor("update news set deleted_at=now() where id=$1", [row.id]);
    expect(await read()).toEqual([]);
  });

  it("requires editor opt-in for both constituency tables", async () => {
    const add =
      "insert into constituency_stats(label_en,value,source,verified_on) values ('Wards','10','Survey',current_date)";
    await expect(officer(add)).rejects.toThrow(/row-level security/);
    await editor(add);
    for (const t of ["constituency_profile", "constituency_stats"]) {
      const read = () => as("anon", "select id from " + t);
      const publish = "update " + t + " set is_public=true returning id";
      expect(await read()).toEqual([]);
      expect(await officer(publish)).toEqual([]);
      await expect(as("anon", publish)).rejects.toThrow(/permission denied/);
      expect(await editor(publish)).toHaveLength(1);
      expect(await read()).toHaveLength(1);
    }
  });

  it("counts only eligible anonymous downloads", async () => {
    const add = "insert into publications(title_en) values ('Book') returning id";
    await expect(officer(add)).rejects.toThrow(/row-level security/);
    const id = (await editor(add))[0]!.id;
    for (const change of [
      "publication_status='draft'",
      "publication_status='published'",
      "allow_download=false",
      "allow_download=true,deleted_at=now()",
    ]) {
      await editor("update publications set " + change + " where id=$1", [id]);
      await as("anon", "select record_publication_download($1)", [id]);
    }
    expect(await as("anon", "select id from publications where id=$1", [id])).toEqual([]);
    expect(await one("select download_count from publications where id=$1", [id])).toEqual({
      download_count: 1,
    });
    await expect(as("anon", "update publications set download_count=99")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("completes one archive row with a date and budget", async () => {
    const save =
      "select save_post(null,'development_work','proposed','Archive',null,null,null,'draft',false,'{}',null,'{}',p_location_en=>'Ward',p_budget=>42.50) as id";
    await expect(officer(save)).rejects.toThrow(/row-level security/);
    const id = (await editor(save))[0]!.id;
    await editor("update posts set project_status='approved' where id=$1", [id]);
    await editor("update posts set project_status='in_progress' where id=$1", [id]);
    await editor("select complete_project($1,true)", [id]);
    await expect(editor("select complete_project($1,true)", [id])).rejects.toThrow();
    expect(
      await as(
        "anon",
        "select id,location_en,budget::text,completion_date is not null as dated from posts where title_en='Archive' and project_status='completed'",
      ),
    ).toEqual([{ id, location_en: "Ward", budget: "42.50", dated: true }]);
  });

  it("restricts reports to super admins and seven non-personal fields", async () => {
    const c = await newComplaint(null);
    const sql =
      "select * from complaint_report('2000-01-01','2100-01-01') where complaint_number=$1";
    for (const run of [officer, editor])
      await expect(run(sql, [c.complaint_number])).rejects.toThrow(/Super admin/);
    await expect(as("anon", sql, [c.complaint_number])).rejects.toThrow(/permission denied/);
    const row = (await admin(sql, [c.complaint_number]))[0]!;
    expect(Object.keys(row)).toEqual([
      "complaint_number",
      "category",
      "department",
      "status",
      "priority",
      "created_at",
      "resolved_at",
    ]);
    expect(JSON.stringify(row)).not.toMatch(/Synthetic|9000000000/i);
    expect(await admin("select * from complaint_report('1999-01-01','1999-01-01')")).toEqual([]);
  });

  it("protects the last active admin across profiles and role changes", async () => {
    const disable = "update profiles set is_active=false where id=$1";
    const remove = "delete from user_roles where user_id=$1";
    for (const sql of [
      disable,
      remove,
      "delete from profiles where id=$1",
      "update user_roles set role_id=(select id from roles where name='content_editor') where user_id=$1",
    ]) {
      await expect(admin(sql, [ADMIN]), sql).rejects.toThrow(/last active super admin/);
    }
    await admin("insert into user_roles select $1,id from roles where name='super_admin'", [
      NOBODY,
    ]);
    await admin(disable, [NOBODY]);
    expect(await one("select deactivated_by from profiles where id=$1", [NOBODY])).toEqual({
      deactivated_by: ADMIN,
    });
    await expect(admin(remove, [ADMIN])).rejects.toThrow(/last active super admin/);
    await admin(remove, [NOBODY]);
    await admin("update profiles set is_active=true where id=$1", [NOBODY]);
  });
});

it("keeps the seventh counter digit", async () => {
  await newComplaint(null);
  await db.query(
    "update app_private.complaint_counters set last_value=999999 where year=extract(year from now() at time zone 'Asia/Kolkata')",
  );
  expect((await newComplaint()).complaint_number).toMatch(/-1000000$/);
});

it("rejects a competing active image hash and releases it after soft deletion", async () => {
  const first = await newMedia("hash-first.webp");
  const second = await newMedia("hash-second.webp");
  const setHash = (id: string) =>
    db.query("update media set sha256=repeat('a',64) where id=$1", [id]);
  await setHash(first);
  await expect(setHash(second)).rejects.toMatchObject({ code: "23505" });
  await db.query("update media set deleted_at=now() where id=$1", [first]);
  await setHash(second);
});
