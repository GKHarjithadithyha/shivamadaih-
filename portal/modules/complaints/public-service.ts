import "server-only";

import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";

import { after } from "next/server";

import { getSupabaseAdminEnv } from "@/config/env";
import { STORAGE_BUCKETS } from "@/constants";
import {
  checkTwilioVerification,
  sendVerificationCode,
  smsProvider,
  startTwilioVerification,
} from "@/lib/sms";
import { buildStorageObjectPath } from "@/lib/storage";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/db-error";
import {
  AppError,
  AuthenticationError,
  ConflictError,
  InternalError,
  ValidationError,
} from "@/lib/utils/errors";
import { storeFile } from "@/modules/media/upload";
import type { ComplaintStatus } from "@/types/domain";
import type { TrackedComplaint } from "@/types/tracking";

import type { CitizenResponse, ComplaintSubmission } from "./public-schema";

const HOUR = 3600;
const PHOTO_LINK_SECONDS = 15 * 60;

/** Keyed, so a leaked database does not reveal addresses, codes or session cookies. */
function keyedHash(value: string): string {
  return createHmac("sha256", getSupabaseAdminEnv().supabaseSecretKey).update(value).digest("hex");
}

/**
 * The address added by the nearest proxy, which a visitor cannot forge behind one proxy.
 * shortcut: assumes one trusted proxy (as on Vercel), read the platform's own header if there are more.
 */
export function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

async function limit(key: string, max: number, seconds: number): Promise<void> {
  const allowed = unwrap(
    await createSupabaseAdminClient().rpc("consume_rate_limit", {
      p_key_hash: keyedHash(`limit:${key}`),
      p_limit: max,
      p_window_seconds: seconds,
    }),
  );
  if (!allowed) {
    throw new AppError({
      code: "RATE_LIMITED",
      message: "Too many requests. Please try again later.",
      statusCode: 429,
    });
  }
}

/** Many homes share one mobile-network address, so this limit is generous. */
export async function limitSubmissions(address: string): Promise<void> {
  await limit(`submit-ip:${address}`, 60, HOUR);
}

export async function submitComplaint(
  input: ComplaintSubmission,
  photo: { buffer: Buffer; mimeType: string } | null,
): Promise<{ reference: string; photoSaved: boolean }> {
  const supabase = createSupabaseAdminClient();
  const [category, department] = await Promise.all([
    supabase
      .from("complaint_categories")
      .select("id")
      .eq("id", input.categoryId)
      .eq("is_active", true)
      .maybeSingle(),
    input.departmentId
      ? supabase
          .from("departments")
          .select("id")
          .eq("id", input.departmentId)
          .eq("is_active", true)
          .maybeSingle()
      : { data: null, error: null },
  ]);
  if (!unwrap(category)) throw new ValidationError("Choose an issue from the list.");
  if (input.departmentId && !unwrap(department)) {
    throw new ValidationError("Choose a department from the list.");
  }
  // Counted last, so a rejected form does not use up the citizen's own allowance.
  await limit(`submit-phone:${input.phone}`, 5, 24 * HOUR);

  const complaint = unwrap(
    await supabase
      .from("complaints")
      .insert({
        citizen_name: input.name,
        phone: input.phone,
        category_id: input.categoryId,
        department_id: input.departmentId,
        description: input.description,
        address: input.address,
        landmark: input.landmark,
        latitude: input.latitude,
        longitude: input.longitude,
        consent_at: new Date().toISOString(),
      })
      .select("id, complaint_number")
      .single(),
  );

  let photoSaved = false;
  if (photo) {
    // The complaint is already safe, so a storage failure must not tell the citizen to resend it.
    try {
      const bucket = STORAGE_BUCKETS.COMPLAINT_EVIDENCE;
      const path = buildStorageObjectPath({ folder: complaint.id, extension: "webp" });
      await storeFile(
        supabase,
        { bucket, path, body: photo.buffer, contentType: photo.mimeType },
        async () =>
          unwrap(
            await supabase
              .from("complaint_media")
              .insert({
                complaint_id: complaint.id,
                bucket_name: bucket,
                storage_path: path,
                media_type: "complaint_evidence",
              })
              .select("id")
              .single(),
          ),
      );
      photoSaved = true;
    } catch (error) {
      console.error("[Complaint] photograph not stored", error);
    }
  }
  return { reference: complaint.complaint_number, photoSaved };
}

/**
 * Starts mobile verification. The answer is the same whether or not the number and mobile match,
 * and the message is sent after the answer, so its timing reveals nothing either.
 */
export async function startTracking(
  address: string,
  reference: string,
  phone: string,
): Promise<{ challenge: string }> {
  const provider = smsProvider();
  if (!provider) {
    throw new AppError({
      code: "SMS_NOT_CONFIGURED",
      message: "Online tracking is not available yet. Please contact the office.",
      statusCode: 503,
      expose: true,
    });
  }
  await limit(`track-ip:${address}`, 30, HOUR);
  const challenge = randomUUID();
  // Twilio makes and checks its own code. Its approval is then the only way to the stored hash.
  const code = provider === "webhook" ? String(randomInt(1_000_000)).padStart(6, "0") : null;
  const matched = unwrap(
    await createSupabaseAdminClient().rpc("create_tracking_challenge", {
      p_id: challenge,
      p_complaint_number: reference,
      p_phone: phone,
      p_code_hash: keyedHash(code === null ? `twilio:${challenge}` : `code:${challenge}:${code}`),
    }),
  );
  if (matched) {
    after(() =>
      (code === null ? startTwilioVerification(phone) : sendVerificationCode(phone, code)).catch(
        (error: unknown) => console.error("[SMS] code not sent", error),
      ),
    );
  }
  return { challenge };
}

/** Returns the secret for the session cookie. */
export async function verifyTracking(
  address: string,
  challenge: string,
  code: string,
): Promise<string> {
  await limit(`verify-ip:${address}`, 60, HOUR);
  const supabase = createSupabaseAdminClient();
  let codeHash = keyedHash(`code:${challenge}:${code}`);
  if (smsProvider() === "twilio") {
    // The number comes from the open challenge, never from the request.
    const phone = unwrap(await supabase.rpc("get_tracking_challenge_phone", { p_id: challenge }));
    if (!phone) throw new AuthenticationError("Invalid or expired code.");
    const result = await checkTwilioVerification(phone, code);
    if (result === "unavailable") {
      throw new AppError({
        code: "SMS_UNAVAILABLE",
        message: "Verification is temporarily unavailable. Please try again.",
        statusCode: 503,
        expose: true,
      });
    }
    // A refused code keeps its never-matching hash, so the database still counts the try.
    if (result === "approved") codeHash = keyedHash(`twilio:${challenge}`);
  }
  const session = randomBytes(32).toString("base64url");
  const verified = unwrap(
    await supabase.rpc("verify_tracking_challenge", {
      p_id: challenge,
      p_code_hash: codeHash,
      p_session_hash: keyedHash(`session:${session}`),
    }),
  );
  if (!verified) throw new AuthenticationError("Invalid or expired code.");
  return session;
}

async function requireSession(session: string | undefined) {
  const [row] = session
    ? unwrap(
        await createSupabaseAdminClient().rpc("get_tracking_session", {
          p_session_hash: keyedHash(`session:${session}`),
        }),
      )
    : [];
  if (!row) throw new AuthenticationError("Verify your mobile number again.");
  return row;
}

type TimelineEntry = TrackedComplaint["timeline"][number];

interface TrackingResult extends TrackedComplaint {
  timeline: (TimelineEntry & { remarksKn?: string | null })[];
}

export async function getTrackedComplaint(session: string | undefined): Promise<TrackingResult> {
  const { complaint_id, complaint_number, phone } = await requireSession(session);
  const supabase = createSupabaseAdminClient();
  const [citizenView, extra] = await Promise.all([
    supabase.rpc("get_complaint_for_citizen", {
      p_complaint_number: complaint_number,
      p_verified_phone: phone,
    }),
    supabase
      .from("complaints")
      .select(
        `closure_type, departments!complaints_department_id_fkey(name_en, name_kn),
         complaint_media(storage_path, media_type), complaint_feedback(rating, feedback, created_at)`,
      )
      .eq("id", complaint_id)
      .single(),
  ]);
  const view = unwrap(citizenView) as {
    complaint_number: string;
    status: ComplaintStatus;
    external_reference: string | null;
    resolution_notes: string | null;
    timeline: (TimelineEntry & { remarks_kn?: string | null })[];
  } | null;
  if (!view) throw new InternalError("Verified complaint is missing");
  const { departments, complaint_media, complaint_feedback, closure_type } = unwrap(extra);

  const finished = view.status === "resolved" || view.status === "closed";
  const paths = finished
    ? complaint_media
        .filter((item) => item.media_type === "resolution_evidence")
        .map((item) => item.storage_path)
    : [];
  const signed = paths.length
    ? await supabase.storage
        .from(STORAGE_BUCKETS.RESOLUTION_EVIDENCE)
        .createSignedUrls(paths, PHOTO_LINK_SECONDS)
    : null;
  if (signed?.error) console.error("[Complaint] photographs not signed", signed.error.message);

  return {
    reference: view.complaint_number,
    status: view.status,
    department: departments && { en: departments.name_en, kn: departments.name_kn ?? "" },
    externalReference: view.external_reference,
    // Notes are drafts until staff mark the complaint as resolved.
    resolutionNotes: finished ? view.resolution_notes : null,
    timeline: view.timeline.map(({ status, remarks, remarks_kn, at }) => ({
      status,
      remarks,
      remarksKn: remarks_kn ?? null,
      at,
    })),
    resolutionPhotos: (signed?.data ?? []).flatMap((item) => item.signedUrl ?? []),
    feedback: complaint_feedback
      .toSorted((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ rating, feedback }) => ({ rating, feedback })),
    canReopen: finished && closure_type === null,
  };
}

export async function respondToComplaint(
  session: string | undefined,
  response: CitizenResponse,
): Promise<void> {
  const { complaint_id, complaint_number, phone } = await requireSession(session);
  await limit(`respond:${complaint_id}`, 10, HOUR);
  const supabase = createSupabaseAdminClient();
  if (response.choice === "feedback") {
    unwrap(
      await supabase
        .from("complaint_feedback")
        .insert({ complaint_id, rating: response.rating, feedback: response.note })
        .select("id")
        .single(),
    );
    return;
  }
  const reopened = unwrap(
    await supabase.rpc("reopen_complaint_for_citizen", {
      p_complaint_number: complaint_number,
      p_verified_phone: phone,
      p_reason: response.note,
    }),
  );
  if (!reopened) throw new ConflictError("This complaint cannot be reopened.");
}
