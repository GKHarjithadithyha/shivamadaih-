import "server-only";

import type { Staff } from "@/lib/auth/staff";
import { hasPermission } from "@/lib/auth/permissions";
import { toAppError, unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sectionForPost } from "@/modules/cms/sections";
import { statusLabel } from "@/modules/complaints/workflow";

export interface Activity {
  id: string;
  text: string;
  at: string;
  href?: string;
}

const AUDIT_LABELS: Record<string, string> = {
  "content.created": "created content",
  "content.updated": "updated content",
  "content.published": "published content",
  "content.deleted": "deleted content",
  "project.completed": "completed a project",
  "complaint.status_changed": "changed a complaint status",
};

/** Row Level Security limits every number to what this staff member may see. */
export async function getDashboard(staff: Staff) {
  const supabase = await createSupabaseServerClient();
  const total = async (
    query: PromiseLike<{ count: number | null; error: { code?: string; message: string } | null }>,
  ) => {
    const { count, error } = await query;
    if (error) throw toAppError(error);
    return count ?? 0;
  };
  const posts = () =>
    supabase.from("posts").select("id", { count: "exact", head: true }).is("deleted_at", null);
  const complaints = () => supabase.from("complaints").select("id", { count: "exact", head: true });

  const content = hasPermission(staff.roles, "cms:edit")
    ? await Promise.all([
        total(posts().eq("category", "development_work").eq("project_status", "completed")),
        total(
          posts()
            .eq("category", "development_work")
            .in("project_status", ["upcoming", "in_progress"]),
        ),
        total(posts().eq("category", "function_inauguration")),
        total(posts().eq("category", "public_meeting")),
      ])
    : null;
  const cases = hasPermission(staff.roles, "complaints:read_assigned")
    ? await Promise.all([
        total(complaints()),
        total(complaints().not("status", "in", "(resolved,closed)")),
        // Cases closed as spam or duplicates were never resolved.
        total(complaints().in("status", ["resolved", "closed"]).is("closure_type", null)),
      ])
    : null;

  let activity: Activity[] = [];
  if (hasPermission(staff.roles, "audit:read")) {
    const logs = unwrap(
      await supabase
        .from("audit_logs")
        .select("id, action, entity_type, entity_id, actor_id, created_at")
        .neq("entity_type", "post_media")
        .order("created_at", { ascending: false })
        .limit(10),
    );
    const actorIds = [...new Set(logs.flatMap((log) => log.actor_id ?? []))];
    const people = unwrap(
      await supabase.from("profiles").select("id, full_name").in("id", actorIds),
    );
    const names = new Map(people.map((person) => [person.id, person.full_name]));
    activity = logs.map((log) => ({
      id: log.id,
      text: `${(log.actor_id && names.get(log.actor_id)) ?? "System"} ${
        AUDIT_LABELS[log.action] ?? log.action.replaceAll(/[._]/g, " ")
      }`,
      at: log.created_at,
      href:
        log.entity_type === "complaints" && log.entity_id
          ? `/admin/complaints/${log.entity_id}`
          : undefined,
    }));
  } else {
    if (content) {
      const recent = unwrap(
        await supabase
          .from("posts")
          .select("id, title_en, title_kn, category, project_status, updated_at")
          .is("deleted_at", null)
          .order("updated_at", { ascending: false })
          .limit(10),
      );
      activity = recent.map((post) => ({
        id: post.id,
        text: `Updated: ${post.title_en ?? post.title_kn}`,
        at: post.updated_at,
        href: `/admin/${sectionForPost(post)}/${post.id}`,
      }));
    }
    if (cases) {
      const recent = unwrap(
        await supabase
          .from("complaints")
          .select("id, complaint_number, status, updated_at")
          .order("updated_at", { ascending: false })
          .limit(10),
      );
      activity = activity.concat(
        recent.map((row) => ({
          id: row.id,
          text: `${row.complaint_number}: ${statusLabel(row.status)}`,
          at: row.updated_at,
          href: `/admin/complaints/${row.id}`,
        })),
      );
    }
    activity = activity.toSorted((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
  }
  return { content, cases, activity };
}
