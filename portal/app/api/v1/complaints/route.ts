import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE } from "@/modules/complaints/public-http";
import { complaintSubmissionSchema } from "@/modules/complaints/public-schema";
import {
  clientAddress,
  limitSubmissions,
  submitComplaint,
} from "@/modules/complaints/public-service";
import { readPhoto, readUploadForm } from "@/modules/media/upload";

/** Registers a complaint from the public website. */
export const POST = withApiHandler(async (request) => {
  // Before the body is read, so refused visitors cannot make the server process photographs.
  await limitSubmissions(clientAddress(request));
  const form = await readUploadForm(request);
  const file = form.get("file");
  const input = complaintSubmissionSchema.parse(Object.fromEntries(form));
  const photo = file instanceof File && file.size > 0 ? await readPhoto(file) : null;
  const data = await submitComplaint(input, photo);
  return apiSuccess({ status: 201, data, headers: NO_STORE });
});
