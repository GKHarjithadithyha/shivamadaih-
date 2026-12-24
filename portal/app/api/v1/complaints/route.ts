import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { AuthenticationError } from "@/lib/utils/errors";
import { guestComplaints } from "@/modules/complaints/guest-mode";
import { NO_STORE, readCitizen } from "@/modules/complaints/public-http";
import { complaintSubmissionSchema } from "@/modules/complaints/public-schema";
import {
  citizenPhone,
  clientAddress,
  limitRepeats,
  limitSubmissions,
  recordUnverified,
  submitComplaint,
  trackingToken,
} from "@/modules/complaints/public-service";
import { readPhoto, readUploadForm } from "@/modules/media/upload";

/** Registers a complaint from the public website. */
export const POST = withApiHandler(async (request) => {
  // Before the body is read, so refused visitors cannot make the server process photographs.
  await limitSubmissions(clientAddress(request));
  const form = await readUploadForm(request);
  const file = form.get("file");
  const input = complaintSubmissionSchema.parse(Object.fromEntries(form));
  const guest = guestComplaints();
  if (!guest && citizenPhone(await readCitizen()) !== input.phone) {
    throw new AuthenticationError("Verify your mobile number first.");
  }
  const photo = file instanceof File && file.size > 0 ? await readPhoto(file) : null;
  await limitRepeats(input);
  const { id, ...saved } = await submitComplaint(input, photo);
  if (guest) await recordUnverified(id);
  const data = { ...saved, trackingToken: trackingToken(id) };
  return apiSuccess({ status: 201, data, headers: NO_STORE });
});
