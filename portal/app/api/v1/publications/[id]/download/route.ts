import { publicFileUrl } from "@/lib/storage/public-url";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { unwrap, toAppError } from "@/lib/supabase/db-error";
import { withApiHandler } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";
import { uuidSchema } from "@/lib/validation/common";
export const GET = withApiHandler<{ params: Promise<{ id: string }> }>(
  async (_request, context) => {
    const id = uuidSchema.parse((await context.params).id);
    const db = createSupabasePublicClient();
    const row = unwrap(
      await db
        .from("publications")
        .select("pdf_storage_path")
        .eq("id", id)
        .eq("publication_status", "published")
        .eq("allow_download", true)
        .is("deleted_at", null)
        .single(),
    );
    if (!row.pdf_storage_path) throw new NotFoundError("PDF unavailable.");
    const { error } = await db.rpc("record_publication_download", { id });
    if (error) throw toAppError(error);
    const location =
      publicFileUrl({ bucket_name: "publications", storage_path: row.pdf_storage_path }) +
      "?download";
    return new Response(null, {
      status: 302,
      headers: { Location: location, "Cache-Control": "no-store" },
    });
  },
);
