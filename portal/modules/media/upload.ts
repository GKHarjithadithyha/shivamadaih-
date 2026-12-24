import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { MAX_IMAGE_UPLOAD_BYTES } from "@/constants";
import { optimizeImageToWebp, validateImageUpload } from "@/lib/storage";
import { toAppError } from "@/lib/supabase/db-error";
import { assertBodySize } from "@/lib/utils/body";
import { ValidationError } from "@/lib/utils/errors";
import type { Database } from "@/types/database";

export async function readUploadForm(request: Request): Promise<FormData> {
  assertBodySize(request, MAX_IMAGE_UPLOAD_BYTES + 100_000, "The photograph is larger than 10 MB.");
  const form = await request.formData().catch(() => null);
  if (!form) throw new ValidationError("The form could not be read.");
  return form;
}

/** Checks a photograph's real type and compresses it to WebP, which also drops its GPS metadata. */
export async function readPhoto(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  validateImageUpload({ buffer, declaredMimeType: file.type || undefined });
  return optimizeImageToWebp(buffer);
}

/** Reads the `file` field of a staff upload. */
export async function readImageUpload(request: Request) {
  const form = await readUploadForm(request);
  const file = form.get("file");
  if (!(file instanceof File)) throw new ValidationError("Choose a photograph.");
  return { form, file, filename: file.name.slice(0, 200), image: await readPhoto(file) };
}

/**
 * Stores the file, then saves its record. If the record fails the file is removed again.
 * Staff uploads pass the signed-in user's client, so storage and table policies apply.
 */
export async function storeFile<T>(
  supabase: SupabaseClient<Database>,
  file: { bucket: string; path: string; body: Buffer; contentType: string },
  saveRecord: () => Promise<T>,
  rollback?: () => Promise<boolean>,
): Promise<T> {
  const bucket = supabase.storage.from(file.bucket);
  const { error } = await bucket.upload(file.path, file.body, { contentType: file.contentType });
  if (error) throw toAppError(error);
  try {
    return await saveRecord();
  } catch (cause) {
    const cleanup =
      rollback ?? (async () => Boolean((await bucket.remove([file.path])).data?.length));
    // Retry transient Storage failures only for this generated object.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (await cleanup().catch(() => false)) throw cause;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }

    console.error("[Upload] cleanup unconfirmed", file.bucket, file.path);
    throw cause;
  }
}
