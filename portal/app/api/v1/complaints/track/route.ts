import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readJson, readSession } from "@/modules/complaints/public-http";
import { trackRequestSchema } from "@/modules/complaints/public-schema";
import {
  clientAddress,
  getTrackedComplaint,
  startTracking,
} from "@/modules/complaints/public-service";

/** Asks for a verification code. */
export const POST = withApiHandler(async (request) => {
  const { reference, phone } = trackRequestSchema.parse(await readJson(request));
  const data = await startTracking(clientAddress(request), reference, phone);
  return apiSuccess({ data, headers: NO_STORE });
});

/** The verified citizen's complaint, for refreshing the timeline. */
export const GET = withApiHandler(async () =>
  apiSuccess({ data: await getTrackedComplaint(await readSession()), headers: NO_STORE }),
);
