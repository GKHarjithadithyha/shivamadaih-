import "server-only";
import { createHash } from "node:crypto";
import { messagingConfig, sendStatusSms } from "@/lib/sms";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Row } from "@/types/database";

import { guestComplaints } from "./guest-mode";
import { statusLabel } from "./workflow";

export async function notifyStatus(
  row: Pick<
    Row<"complaints">,
    "id" | "phone" | "complaint_number" | "status" | "consent_at" | "closure_type"
  >,
) {
  try {
    // Guest numbers are unverified, so they get no messages.
    if (guestComplaints()) return;
    if (row.status === "closed" && row.closure_type === "spam") return;
    const env = messagingConfig();
    const { status, phone } = row;
    if (!env || !row.consent_at || !/^[6-9][0-9]{9}$/.test(phone)) return;
    if (!["in_progress", "action_taken", "resolved", "closed"].includes(status)) return;
    // PostgreSQL accepts 32 hex digits as UUID. Its primary key arbitrates concurrent claims.
    // Keep failed claims too: a timed-out message may already have been accepted.
    const id = createHash("sha256")
      .update("complaint-sms:" + row.id + ":" + status)
      .digest("hex")
      .slice(0, 32);
    const db = createSupabaseAdminClient();
    const { error } = await db.from("notifications").insert({
      id,
      complaint_id: row.id,
      channel: "sms",
      notification_type: "complaint_" + status,
    });
    if (error?.code === "23505") return;
    if (error) throw error;
    let accepted = false;
    try {
      await sendStatusSms(env, phone, row.complaint_number, status, statusLabel(status));
      accepted = true;
    } catch {
      console.error("[SMS] Complaint status delivery unconfirmed");
    }
    const saved = await db
      .from("notifications")
      .update({
        delivery_status: accepted ? "sent" : "failed",
        sent_at: accepted ? new Date().toISOString() : null,
      })
      .eq("id", id);
    if (saved.error) throw saved.error;
  } catch {
    console.error("[SMS] Could not record complaint notification");
  }
}
