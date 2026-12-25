// Imports the bundled gallery (public/gallery: 30 photographs and manifest.json) into Supabase
// Storage and the CMS. Albums are created as drafts: nothing appears on the website until staff
// publish an album in the admin panel.
//
// Usage: npm run import:gallery                               dry run, reads ./.env.local
//        npm run import:gallery -- --env-file X               dry run, reads file X
//        npm run import:gallery -- --apply                    writes, local Supabase only
//        npm run import:gallery -- --apply --confirm-project <ref>   writes to that hosted project
//
// It never overwrites a file or a record, never publishes, and never prints a key.
// A second run reuses what the first one made. Any refused photograph stops the whole import.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";
import { parse } from "dotenv";
import sharp from "sharp";

import { extractSupabaseProjectRefFromUrl, parseSupabaseAdminEnv } from "@/lib/validation/env";
import type { Database } from "@/types/database";

import {
  GALLERY_BUCKET,
  planGallery,
  stableUuid,
  type Existing,
  type FileFacts,
  type Manifest,
} from "./gallery-plan";

const args = process.argv.slice(2);
const option = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? (args[at + 1] ?? "") : undefined;
};
const apply = args.includes("--apply");
const envFile = path.resolve(option("--env-file") ?? ".env.local");
const confirmProject = option("--confirm-project")?.trim().toLowerCase();
const galleryDir = path.resolve("public/gallery");

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!fs.existsSync(envFile)) fail(`Environment file not found: ${envFile}`);
const fromProcess = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ""),
);
// The file wins, so a stray shell variable cannot point the import at another project.
const env = parseSupabaseAdminEnv({ ...fromProcess, ...parse(fs.readFileSync(envFile)) });
const host = new URL(env.supabaseUrl).hostname;
const local = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(host);
const ref = extractSupabaseProjectRefFromUrl(env.supabaseUrl);
if (apply && !local && (!ref || confirmProject !== ref)) {
  fail(
    `Refusing to write to ${host}. To import into this hosted project, add --confirm-project ${ref ?? "<ref>"}.`,
  );
}

const db = createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function readFacts(manifest: Manifest) {
  const files = new Map<string, FileFacts | null>();
  const bytes = new Map<string, Buffer>();
  for (const image of manifest.images) {
    const file = path.join(galleryDir, `${image.id}.webp`);
    if (!fs.existsSync(file)) {
      files.set(image.id, null);
      continue;
    }
    const body = fs.readFileSync(file);
    const meta = await sharp(body).metadata();
    if (meta.format !== "webp" || !meta.width || !meta.height) fail(`${file} is not a WebP image.`);
    bytes.set(image.id, body);
    files.set(image.id, {
      sha256: sha(body),
      size: body.length,
      width: meta.width,
      height: meta.height,
      embedded: Boolean(meta.exif || meta.xmp || meta.iptc),
    });
  }
  return { files, bytes };
}

async function readExisting(manifest: Manifest, files: Map<string, FileFacts | null>) {
  // The columns of migration 20261226000300 must exist before anything is planned.
  const schema = await Promise.all([
    db.from("media").select("location_en, location_kn").limit(1),
    db.from("albums").select("category").limit(1),
  ]);
  if (schema.some((result) => result.error)) {
    fail(
      "The target is missing migration 20261226000300_album_category_photo_location. Apply it first.",
    );
  }

  const shas = [...files.values()].flatMap((file) => (file ? [file.sha256] : []));
  const paths = manifest.images.map((image) => `gallery/${image.id}.webp`);
  const media = () =>
    db
      .from("media")
      .select("id, storage_path, sha256")
      .eq("bucket_name", GALLERY_BUCKET)
      .is("deleted_at", null);
  const [bySha, byPath, albums] = await Promise.all([
    media().in("sha256", shas),
    media().in("storage_path", paths),
    db
      .from("albums")
      .select("id")
      .in(
        "id",
        manifest.albums.map((album) => stableUuid(`gallery-album:${album.id}`)),
      ),
  ]).catch((cause: unknown) => fail(`Could not read the target: ${String(cause)}`));
  for (const result of [bySha, byPath, albums]) {
    if (result.error) fail(`Could not read the target: ${result.error.message}`);
  }

  const existing = empty();
  for (const row of bySha.data ?? []) if (row.sha256) existing.mediaBySha.set(row.sha256, row.id);
  for (const row of byPath.data ?? []) existing.rowAtPath.set(row.storage_path, row.sha256);
  for (const row of albums.data ?? []) existing.albumIds.add(row.id);

  // Public bucket: the public address answers 200 with the bytes only when the object exists.
  for (const objectPath of paths) {
    const url = db.storage.from(GALLERY_BUCKET).getPublicUrl(objectPath).data.publicUrl;
    const response = await fetch(url, { cache: "no-store" });
    if (response.ok) {
      existing.objectAtPath.set(objectPath, sha(Buffer.from(await response.arrayBuffer())));
    }
  }
  return existing;
}

function empty(): Existing {
  return {
    mediaBySha: new Map(),
    rowAtPath: new Map(),
    objectAtPath: new Map(),
    albumIds: new Set(),
  };
}

async function main() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(galleryDir, "manifest.json"), "utf8"),
  ) as Manifest;
  const { files, bytes } = await readFacts(manifest);
  const existing = await readExisting(manifest, files);
  const plan = planGallery(manifest, files, existing);

  console.log(`Target: ${host}${local ? " (local)" : ""}`);
  console.log(`Mode: ${apply ? "APPLY" : "dry run (nothing is written)"}\n`);
  for (const step of plan.photos) {
    const detail =
      step.action === "reuse"
        ? `existing record ${step.mediaId}`
        : step.action === "refuse"
          ? step.reason
          : `${step.row.width}x${step.row.height}, ${step.row.category}, ${step.row.approval_status}` +
            (step.row.location_en ? `, place: ${step.row.location_en}` : "");
    console.log(`photo  ${step.id.padEnd(16)} ${step.action.padEnd(7)} ${detail}`);
  }
  for (const step of plan.albums) {
    const detail =
      step.action === "create"
        ? `draft, ${step.row.category}, ${step.mediaIds.length} photographs`
        : step.reason;
    console.log(`album  ${step.id.padEnd(16)} ${step.action.padEnd(7)} ${detail}`);
  }

  const problems =
    plan.photos.filter((step) => step.action === "refuse").length +
    plan.albums.filter((step) => step.action === "blocked").length;
  if (problems) fail(`\n${problems} problem(s). Nothing was written. Fix them and run again.`);
  if (!apply) return console.log("\nDry run complete. Add --apply to import.");
  const work =
    plan.photos.some((step) => step.action === "upload" || step.action === "record") ||
    plan.albums.some((step) => step.action === "create");
  if (!work) return console.log("\nNothing to import: everything is already there.");

  for (const step of plan.photos) {
    if (step.action === "reuse" || step.action === "refuse") continue;
    const bucket = db.storage.from(GALLERY_BUCKET);
    if (step.action === "upload") {
      const { error } = await bucket.upload(step.path, bytes.get(step.id)!, {
        contentType: "image/webp",
        upsert: false,
      });
      if (error) fail(`Upload of ${step.path} failed, nothing replaced: ${error.message}`);
    }
    // shortcut: perceptual_hash stays empty (the hash helper is server-only); exact duplicates
    // are still caught by sha256. Fill it if similar-photo warnings must cover imported photos.
    const { error } = await db.from("media").insert(step.row);
    if (error) {
      if (step.action === "upload") await bucket.remove([step.path]);
      fail(`Record for ${step.path} failed: ${error.message}`);
    }
  }

  for (const step of plan.albums) {
    if (step.action !== "create") continue;
    const created = await db.from("albums").insert(step.row);
    if (created.error) fail(`Album ${step.id} failed: ${created.error.message}`);
    const linked = await db.from("album_media").insert(
      step.mediaIds.map((mediaId, order) => ({
        album_id: step.row.id,
        media_id: mediaId,
        display_order: order,
      })),
    );
    const cover = linked.error
      ? linked
      : await db.from("albums").update({ cover_image_id: step.mediaIds[0]! }).eq("id", step.row.id);
    if (cover.error) {
      await db.from("albums").delete().eq("id", step.row.id);
      fail(`Album ${step.id} failed and was removed again: ${cover.error.message}`);
    }
  }
  console.log("\nImported. The albums are drafts: review and publish them in Admin > Albums.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
