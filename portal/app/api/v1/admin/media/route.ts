import { createHash } from "node:crypto";
import { findMatches, perceptualHash } from "@/modules/media/hash";
import { z } from "zod";

import { requireStaff } from "@/lib/auth/staff";
import { buildStorageObjectPath } from "@/lib/storage";
import { publicFileUrl } from "@/lib/storage/public-url";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { AppError } from "@/lib/utils/errors";
import { readImageUpload, storeFile } from "@/modules/media/upload";

const bucketSchema = z.enum(["public-portfolio", "profile-images", "website-assets"]);

export const POST = withApiHandler(async (request) => {
  const staff = await requireStaff("media:manage");
  const { form, file, filename, image } = await readImageUpload(request);
  const bucket = bucketSchema.parse(form.get("bucket"));
  const path = buildStorageObjectPath({
    folder: String(new Date().getFullYear()),
    extension: "webp",
  });
  const supabase = await createSupabaseServerClient();
  const sha256 = createHash("sha256")
    .update(Buffer.from(await file.arrayBuffer()))
    .digest("hex");
  const perceptual_hash = await perceptualHash(image.buffer);
  const matches = await findMatches(supabase, sha256, perceptual_hash, bucket);
  if (matches.duplicate) {
    return apiSuccess({ data: { ...matches, ...matches.duplicate, name: filename } });
  }
  try {
    const media = await storeFile(
      supabase,
      { bucket, path, body: image.buffer, contentType: image.mimeType },
      async () =>
        unwrap(
          await supabase
            .from("media")
            .insert({
              bucket_name: bucket,
              storage_path: path,
              original_filename: filename,
              mime_type: image.mimeType,
              file_size: image.sizeBytes,
              width: image.width,
              height: image.height,
              uploaded_by: staff.id,
              sha256,
              perceptual_hash,
            })
            .select("id, original_filename, bucket_name, storage_path")
            .single(),
        ),
    );
    return apiSuccess({
      status: 201,
      data: { ...matches, id: media.id, name: media.original_filename, url: publicFileUrl(media) },
    });
  } catch (error) {
    if (error instanceof AppError && error.code === "CONFLICT") {
      const winner = await findMatches(supabase, sha256, perceptual_hash, bucket);
      if (winner.duplicate)
        return apiSuccess({ data: { ...winner, ...winner.duplicate, name: filename } });
    }
    throw error;
  }
});
