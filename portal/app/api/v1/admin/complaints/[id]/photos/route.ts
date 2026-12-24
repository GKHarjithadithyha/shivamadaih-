import { requireStaff } from "@/lib/auth/staff";
import { STORAGE_BUCKETS } from "@/constants";
import { buildStorageObjectPath } from "@/lib/storage";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { uuidSchema } from "@/lib/validation/common";
import { readImageUpload, storeFile } from "@/modules/media/upload";

/** Adds a private resolution photograph to a complaint the staff member can access. */
export const POST = withApiHandler<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const complaintId = uuidSchema.parse((await params).id);
    const staff = await requireStaff("complaints:manage");
    const { image, filename } = await readImageUpload(request);
    const bucket = STORAGE_BUCKETS.RESOLUTION_EVIDENCE;
    const path = buildStorageObjectPath({ folder: complaintId, extension: "webp" });
    const supabase = await createSupabaseServerClient();
    const media = await storeFile(
      supabase,
      { bucket, path, body: image.buffer, contentType: image.mimeType },
      async () =>
        unwrap(
          await supabase
            .from("complaint_media")
            .insert({
              complaint_id: complaintId,
              bucket_name: bucket,
              storage_path: path,
              media_type: "resolution_evidence",
              uploaded_by: staff.id,
            })
            .select("id")
            .single(),
        ),
      async () => {
        // Staff cannot delete evidence. Only clean up this generated path after
        // confirming the insert didn't commit before a lost response.
        const admin = createSupabaseAdminClient();
        const result = await admin
          .from("complaint_media")
          .select("id")
          .eq("bucket_name", bucket)
          .eq("storage_path", path)
          .maybeSingle();
        if (result.error || result.data) return false;
        return Boolean((await admin.storage.from(bucket).remove([path])).data?.length);
      },
    );
    // No address is returned: private files are only shown through short-lived signed links.
    return apiSuccess({ status: 201, data: { id: media.id, name: filename, url: "" } });
  },
);
