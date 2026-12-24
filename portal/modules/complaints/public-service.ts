import "server-only";

import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";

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
import type { CitizenComplaint, TrackedComplaint } from "@/types/tracking";

import { guestComplaints } from "./guest-mode";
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
): Promise<{ id: string; reference: string; photoSaved: boolean }> {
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
  return { id: complaint.id, reference: complaint.complaint_number, photoSaved };
}

function requireProvider() {
  // Guest mode sends no SMS at all.
  const provider = guestComplaints() ? null : smsProvider();
  if (!provider) {
    throw new AppError({
      code: "SMS_NOT_CONFIGURED",
      message: "Online tracking is not available yet. Please contact the office.",
      statusCode: 503,
      expose: true,
    });
  }
  return provider;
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
  const provider = requireProvider();
  await limit(`track-ip:${address}`, 30, HOUR);
  await limit(`track-phone:${phone}`, 1, 60);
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
    after(async () => {
      if (code === null) await startTwilioVerification(phone);
      else
        await sendVerificationCode(phone, code).catch(() => console.error("[SMS] code not sent"));
    });
  }
  return { challenge };
}

/** Returns the secret for the session cookie. */
export async function verifyTracking(
  address: string,
  challenge: string,
  code: string,
): Promise<string> {
  const provider = requireProvider();
  await limit(`verify-ip:${address}`, 60, HOUR);
  const supabase = createSupabaseAdminClient();
  let codeHash = keyedHash(`code:${challenge}:${code}`);
  if (provider === "twilio") {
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

// ---------- Guest tracking: a private link token. Signed, so nothing new is stored. ----------

export function trackingToken(complaintId: string): string {
  return `${complaintId}.${keyedHash(`guest:${complaintId}`)}`;
}

/** The complaint a private link belongs to, or null for anything altered. */
async function guestComplaint(token: string) {
  const [id = "", signature = ""] = token.split(".");
  if (!signatureMatches(signature, `guest:${id}`)) return null;
  const row = unwrap(
    await createSupabaseAdminClient()
      .from("complaints")
      .select("id, complaint_number, phone")
      .eq("id", id)
      .maybeSingle(),
  );
  return row && { complaint_id: row.id, complaint_number: row.complaint_number, phone: row.phone };
}

/** Returns the value for the session cookie, which is the token itself. */
export async function openTrackingLink(address: string, token: string): Promise<string> {
  await limit(`link-ip:${address}`, 60, HOUR);
  if (!(await guestComplaint(token))) {
    throw new AuthenticationError("This tracking link is not valid.");
  }
  return token;
}

/** Refuses the same complaint sent twice in a row, for example by a double tap or a retry. */
export async function limitRepeats(input: ComplaintSubmission): Promise<void> {
  await limit(`repeat:${input.phone}:${input.categoryId}:${input.description}`, 1, 10 * 60);
}

/** Marks a complaint whose mobile number nobody has proved. Never fails the submission. */
export async function recordUnverified(complaintId: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("audit_logs").insert({
    action: "complaint.mobile_unverified",
    entity_type: "complaint",
    entity_id: complaintId,
  });
  if (error) console.error("[Complaint] unverified mark not stored", error.message);
}

async function requireSession(session: string | undefined) {
  // A dot only appears in a private link token; an SMS session secret is base64url.
  if (session?.includes(".")) {
    const found = await guestComplaint(session);
    if (found) return found;
    throw new AuthenticationError("This tracking link is not valid.");
  }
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
         complaint_media(bucket_name, storage_path, media_type), complaint_feedback(rating, feedback, created_at)`,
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

  const finished =
    view.status === "resolved" || (view.status === "closed" && closure_type === null);
  const paths = finished
    ? complaint_media
        .filter(
          (item) =>
            item.media_type === "resolution_evidence" &&
            item.bucket_name === STORAGE_BUCKETS.RESOLUTION_EVIDENCE &&
            item.storage_path.startsWith(`${complaint_id}/`) &&
            /^[a-zA-Z0-9_-]+\.webp$/.test(item.storage_path.slice(complaint_id.length + 1)),
        )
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

// ---------- Citizen sign-in by mobile number. Signed values only, nothing new is stored. ----------

export const CITIZEN_SECONDS = 12 * HOUR;
const CODE_SECONDS = 5 * 60;
const seconds = () => Math.floor(Date.now() / 1000);

function signatureMatches(signature: string, value: string): boolean {
  const expected = Buffer.from(keyedHash(value));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const unavailable = () =>
  new AppError({
    code: "SMS_UNAVAILABLE",
    message: "Verification is temporarily unavailable. Please try again.",
    statusCode: 503,
    expose: true,
  });

/** Sends a code to a mobile number. The limits bound what a stranger can spend on SMS. */
export async function startCitizenCode(
  address: string,
  phone: string,
): Promise<{ challenge: string }> {
  const provider = requireProvider();
  await limit(`citizen-ip:${address}`, 30, HOUR);
  await limit(`citizen-phone:${phone}`, 1, 60);
  await limit(`citizen-phone-day:${phone}`, 10, 24 * HOUR);
  const expires = seconds() + CODE_SECONDS;
  if (provider === "twilio") {
    if ((await startTwilioVerification(phone)) === "unavailable") throw unavailable();
    return { challenge: `${expires}.twilio` };
  }
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await sendVerificationCode(phone, code).catch(() => {
    throw unavailable();
  });
  return { challenge: `${expires}.${keyedHash(`citizen-code:${phone}:${expires}:${code}`)}` };
}

/** Returns the signed value for the citizen session cookie. */
export async function verifyCitizenCode(
  address: string,
  phone: string,
  code: string,
  challenge: string,
): Promise<string> {
  const provider = requireProvider();
  await limit(`citizen-verify-ip:${address}`, 60, HOUR);
  await limit(`citizen-verify:${phone}`, 5, 10 * 60);
  if (provider === "twilio") {
    const result = await checkTwilioVerification(phone, code);
    if (result === "unavailable") throw unavailable();
    if (result !== "approved") throw new AuthenticationError("Invalid or expired code.");
  } else {
    const [expires = "", signature = ""] = challenge.split(".");
    if (
      !(Number(expires) > seconds()) ||
      !signatureMatches(signature, `citizen-code:${phone}:${expires}:${code}`)
    ) {
      throw new AuthenticationError("Invalid or expired code.");
    }
  }
  const until = seconds() + CITIZEN_SECONDS;
  return `${phone}.${until}.${keyedHash(`citizen:${phone}:${until}`)}`;
}

/** The verified mobile number inside the cookie, or null if it is missing, altered or expired. */
export function citizenPhone(token: string | undefined): string | null {
  const [phone = "", expires = "", signature = ""] = token?.split(".") ?? [];
  return Number(expires) > seconds() && signatureMatches(signature, `citizen:${phone}:${expires}`)
    ? phone
    : null;
}

export async function listCitizenComplaints(phone: string): Promise<CitizenComplaint[]> {
  const rows = unwrap(
    await createSupabaseAdminClient()
      .from("complaints")
      .select("complaint_number, status, created_at, complaint_categories(name_en, name_kn)")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .limit(50),
  );
  return rows.map(({ complaint_number, status, created_at, complaint_categories }) => ({
    reference: complaint_number,
    status: status as ComplaintStatus,
    at: created_at,
    category: {
      en: complaint_categories?.name_en ?? "",
      kn: complaint_categories?.name_kn ?? "",
    },
  }));
}

/**
 * Opens one of the citizen's own complaints without a second SMS. The database still
 * requires the number and the mobile to match, so another person's ID opens nothing.
 */
export async function openCitizenComplaint(phone: string, reference: string): Promise<string> {
  const supabase = createSupabaseAdminClient();
  const id = randomUUID();
  const codeHash = keyedHash(`citizen-open:${id}`);
  const session = randomBytes(32).toString("base64url");
  const matched = unwrap(
    await supabase.rpc("create_tracking_challenge", {
      p_id: id,
      p_complaint_number: reference,
      p_phone: phone,
      p_code_hash: codeHash,
    }),
  );
  const opened =
    matched &&
    unwrap(
      await supabase.rpc("verify_tracking_challenge", {
        p_id: id,
        p_code_hash: codeHash,
        p_session_hash: keyedHash(`session:${session}`),
      }),
    );
  if (!opened) {
    throw new ConflictError("This complaint cannot be opened now. Please try again in an hour.");
  }
  return session;
}
