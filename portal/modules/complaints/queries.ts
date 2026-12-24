import "server-only";

import { APP_CONFIG } from "@/config/app";
import { toAppError, unwrap } from "@/lib/supabase/db-error";
import { containsAny } from "@/lib/supabase/search";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

const SIGNED_LINK_SECONDS = 300;

export interface ComplaintFilters {
  search: string;
  /** A status, or `pending`, `finished` or `unassigned`. */
  status: string;
  category: string;
  department: string;
  page: number;
}

/** Row Level Security returns every case to the super admin and only assigned ones to officers. */
export async function listComplaints(filters: ComplaintFilters) {
  const size = APP_CONFIG.pagination.defaultLimit;
  const from = (filters.page - 1) * size;
  const supabase = await createSupabaseServerClient();
  let query = supabase.from("complaints").select(
    `id, complaint_number, status, priority, created_at, closure_type, assigned_to,
       complaint_categories(name_en), departments(name_en)`,
    { count: "exact" },
  );
  if (filters.status === "pending") query = query.not("status", "in", "(resolved,closed)");
  else if (filters.status === "finished") {
    query = query.in("status", ["resolved", "closed"]).is("closure_type", null);
  } else if (filters.status === "unassigned") {
    query = query.is("assigned_to", null).neq("status", "closed");
  } else if (filters.status) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.department) query = query.eq("department_id", filters.department);
  if (filters.search) {
    query = query.or(
      containsAny(["complaint_number", "citizen_name", "phone", "landmark"], filters.search),
    );
  }
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + size - 1);
  if (error && error.code !== "PGRST103") throw toAppError(error);
  return { complaints: data ?? [], total: count ?? 0 };
}

export async function getComplaint(id: string) {
  if (!uuidSchema.safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("complaints")
    .select(
      `*, complaint_categories(name_en, name_kn), departments(name_en),
       complaint_history!complaint_history_complaint_id_fkey(id, previous_status, new_status, public_remarks, public_remarks_kn, internal_reason,
         changed_by, created_at, profiles(full_name)),
       complaint_notes(id, note, created_by, created_at, profiles(full_name)),
       complaint_media(id, bucket_name, storage_path, media_type, created_at),
       complaint_feedback(id, rating, feedback, created_at),
       complaint_publications(id, post_id, approved_at,
         posts(title_en, title_kn, description_en, description_kn, publication_status))`,
    )
    .eq("id", id)
    .order("created_at", { referencedTable: "complaint_history" })
    .order("created_at", { referencedTable: "complaint_notes" })
    .order("created_at", { referencedTable: "complaint_media" })
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;

  // Recorded when a complaint arrived without mobile verification.
  const { count: unverified } = await supabase
    .from("audit_logs")
    .select("id", { count: "exact", head: true })
    .eq("entity_id", id)
    .eq("action", "complaint.mobile_unverified");

  const { complaint_media, ...complaint } = data;
  const files = await Promise.all(
    complaint_media.map(async (file) => {
      const { data: signed } = await supabase.storage
        .from(file.bucket_name)
        .createSignedUrl(file.storage_path, SIGNED_LINK_SECONDS);
      return {
        id: file.id,
        type: file.media_type,
        url: signed?.signedUrl ?? null,
        isImage: /\.(webp|jpe?g|png)$/i.test(file.storage_path),
      };
    }),
  );
  let duplicateNumber: string | null = null;
  if (complaint.duplicate_of) {
    const original = await supabase
      .from("complaints")
      .select("complaint_number")
      .eq("id", complaint.duplicate_of)
      .maybeSingle();
    duplicateNumber = original.data?.complaint_number ?? null;
  }
  return { ...complaint, mobileUnverified: !!unverified, files, duplicateNumber };
}

/** Unassigned cases without any citizen details, for officers. */
export async function getUnassignedQueue() {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.rpc("get_unassigned_complaint_queue"));
}

export async function listCategories() {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.from("complaint_categories").select("id, name_en").order("name_en"));
}

export async function listDepartments() {
  const supabase = await createSupabaseServerClient();
  return unwrap(await supabase.from("departments").select("*").order("name_en"));
}

/** Active staff who can handle complaints. Only the super admin may read other profiles. */
export async function listOfficers() {
  const supabase = await createSupabaseServerClient();
  const people = unwrap(
    await supabase
      .from("profiles")
      .select("id, full_name, user_roles!inner(roles!inner(name))")
      .eq("is_active", true)
      .in("user_roles.roles.name", ["complaint_officer", "super_admin"])
      .order("full_name"),
  );
  return people.map((person) => ({ id: person.id, name: person.full_name }));
}
