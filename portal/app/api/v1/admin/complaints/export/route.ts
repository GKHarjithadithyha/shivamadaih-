import { z } from "zod";
import { requireStaff } from "@/lib/auth/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/supabase/db-error";
import { withApiHandler } from "@/lib/utils/api-response";
import { AuthorizationError } from "@/lib/utils/errors";
import { csvCell } from "@/modules/complaints/csv";
import { statusLabel } from "@/modules/complaints/workflow";
const columns = [
  "complaint_number",
  "category",
  "department",
  "status",
  "priority",
  "created_at",
  "resolved_at",
] as const;
const dates = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine((d) => d.from <= d.to, "Check the date range.");
export const GET = withApiHandler(async (request) => {
  const staff = await requireStaff("complaints:manage");
  if (!staff.roles.includes("super_admin")) throw new AuthorizationError("Super admin required.");
  const args = dates.parse(Object.fromEntries(new URL(request.url).searchParams));
  const db = await createSupabaseServerClient();
  const lines = [columns.join(",")];
  for (let offset = 0; ; offset += 500) {
    const rows = unwrap(
      await db
        .rpc("complaint_report", args)
        .order("created_at")
        .order("complaint_number")
        .range(offset, offset + 499),
    );
    for (const row of rows) {
      const cells = { ...row, status: statusLabel(row.status) };
      lines.push(columns.map((key) => csvCell(cells[key])).join(","));
    }
    if (rows.length < 500) break;
  }
  return new Response("\uFEFF" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=complaints.csv",
      "Cache-Control": "no-store",
    },
  });
});
