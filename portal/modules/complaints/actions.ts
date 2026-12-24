"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { hasAnyRole } from "@/lib/auth/permissions";
import { requireStaff } from "@/lib/auth/staff";
import { unwrap } from "@/lib/supabase/db-error";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runAction } from "@/lib/utils/action";
import { complaintStatusSchema, uuidSchema } from "@/lib/validation/common";
import type { ActionResult } from "@/types/action";

import { notifyStatus } from "./notifications";
import { PRIORITIES, statusLabel } from "./workflow";

const optionalId = z.union([z.literal("").transform(() => null), uuidSchema]);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => value || null);

function done(message: string): ActionResult {
  revalidatePath("/admin", "layout");
  return { ok: true, message };
}

export async function updateStatus(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const status = complaintStatusSchema.parse(form.get("status"));
    const remarks = optionalText(2000).parse(form.get("remarks"));
    await requireStaff("complaints:manage");
    const supabase = await createSupabaseServerClient();
    const complaint = unwrap(
      await supabase.rpc("update_complaint_status", {
        p_complaint_id: id,
        p_status: status,
        p_public_remarks: remarks,
        p_public_remarks_kn: optionalText(2000).parse(form.get("remarks_kn") ?? ""),
      }),
    );
    await notifyStatus(complaint);
    return done(`Status changed to ${statusLabel(status)}.`);
  });
}

export async function assignComplaint(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const department = optionalId.parse(form.get("department"));
    const staff = await requireStaff("complaints:manage");
    const supabase = await createSupabaseServerClient();
    // Officers choose the department only. The assigned officer stays as it is.
    const assignee = hasAnyRole(staff.roles, ["super_admin"])
      ? optionalId.parse(form.get("officer"))
      : staff.id;
    const { error } = await supabase.rpc("assign_complaint", {
      p_complaint_id: id,
      p_department_id: department,
      p_assignee: assignee,
    });
    unwrap({ data: true, error });
    return done("Assignment saved.");
  });
}

export async function closeComplaint(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const type = z.enum(["spam", "duplicate"], "Choose a reason type.").parse(form.get("type"));
    const reason = z.string().trim().min(1, "Enter a reason.").max(2000).parse(form.get("reason"));
    const duplicate = optionalText(30).parse(form.get("duplicate"));
    if (type === "duplicate" && !duplicate) {
      return { ok: false, error: "Enter the number of the original complaint." };
    }
    await requireStaff("complaints:manage");
    const supabase = await createSupabaseServerClient();
    const complaint = unwrap(
      await supabase.rpc("close_complaint", {
        p_complaint_id: id,
        p_closure_type: type,
        p_reason: reason,
        p_duplicate_number: type === "duplicate" ? duplicate!.toUpperCase() : null,
      }),
    );
    if (type !== "spam") await notifyStatus(complaint);
    return done(type === "spam" ? "Closed as spam." : "Closed as a duplicate.");
  });
}

export async function updateDetails(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const values = {
      category_id: uuidSchema.parse(form.get("category")),
      priority: z.enum(PRIORITIES as [string, ...string[]]).parse(form.get("priority")),
      external_reference: optionalText(100).parse(form.get("external_reference")),
      resolution_notes: optionalText(4000).parse(form.get("resolution_notes")),
    };
    await requireStaff("complaints:manage");
    const supabase = await createSupabaseServerClient();
    unwrap(await supabase.from("complaints").update(values).eq("id", id).select("id").single());
    return done("Details saved.");
  });
}

export async function addNote(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const note = z.string().trim().min(1, "Write a remark.").max(4000).parse(form.get("note"));
    const staff = await requireStaff("complaints:manage");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("complaint_notes")
      .insert({ complaint_id: id, note, created_by: staff.id });
    unwrap({ data: true, error });
    return done("Internal remark added.");
  });
}

export async function createStory(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("id"));
    const title_en = optionalText(200).parse(form.get("title_en"));
    const title_kn = optionalText(200).parse(form.get("title_kn"));
    if (!title_en && !title_kn) {
      return { ok: false, error: "Enter a title in English or Kannada." };
    }
    await requireStaff("complaints:prepare_public_story");
    const supabase = await createSupabaseServerClient();
    unwrap(
      await supabase.rpc("create_public_story", {
        p_complaint_id: id,
        p_title_en: title_en,
        p_title_kn: title_kn,
        p_description_en: optionalText(20_000).parse(form.get("description_en")),
        p_description_kn: optionalText(20_000).parse(form.get("description_kn")),
      }),
    );
    return done("Story prepared. It stays private until the super admin approves it.");
  });
}

export async function approveStory(form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const id = uuidSchema.parse(form.get("post"));
    // The database accepts approval from the super admin only.
    await requireStaff("settings:manage");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("approve_public_story", { p_post_id: id });
    unwrap({ data: true, error });
    return done("Story approved and published.");
  });
}
