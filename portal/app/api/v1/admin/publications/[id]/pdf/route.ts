import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth/staff";
import { MAX_PDF_UPLOAD_BYTES } from "@/constants";
import { validatePdfUpload, buildStorageObjectPath } from "@/lib/storage";
import { publicFileUrl } from "@/lib/storage/public-url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { withApiHandler, apiSuccess } from "@/lib/utils/api-response";
import { assertBodySize } from "@/lib/utils/body";
import { ValidationError } from "@/lib/utils/errors";
import { uuidSchema } from "@/lib/validation/common";
import { storeFile } from "@/modules/media/upload";
export const POST = withApiHandler<{ params: Promise<{ id: string }> }>(
  async (request, context) => {
    await requireStaff("publications:manage");
    const id = uuidSchema.parse((await context.params).id);
    assertBodySize(request, MAX_PDF_UPLOAD_BYTES + 100000);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new ValidationError("Choose a PDF.");
    const body = Buffer.from(await file.arrayBuffer());
    const contentType = validatePdfUpload({
      buffer: body,
      declaredMimeType: file.type || undefined,
    });
    const db = await createSupabaseServerClient();
    const old = unwrap(
      await db
        .from("publications")
        .select("pdf_storage_path,updated_at")
        .eq("id", id)
        .is("deleted_at", null)
        .single(),
    );
    const path = buildStorageObjectPath({ folder: id, extension: "pdf" });
    await storeFile(db, { bucket: "publications", path, body, contentType }, async () =>
      unwrap(
        await db
          .from("publications")
          .update({
            pdf_storage_path: path,
            pdf_original_filename: file.name.slice(0, 200),
            pdf_file_size: file.size,
          })
          .eq("id", id)
          .eq("updated_at", old.updated_at)
          .is("deleted_at", null)
          .select("id")
          .single(),
      ),
    );
    if (old.pdf_storage_path) {
      const result = await db.storage.from("publications").remove([old.pdf_storage_path]);
      if (!result.data?.length) console.error("[PDF] Old file remains for publication", id);
    }
    revalidatePath("/admin/publications", "layout");
    revalidatePath("/", "layout");
    return apiSuccess({
      data: { url: publicFileUrl({ bucket_name: "publications", storage_path: path }) },
    });
  },
);
