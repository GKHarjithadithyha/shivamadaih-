import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readJson, writeSession } from "@/modules/complaints/public-http";
import { trackingLinkSchema } from "@/modules/complaints/public-schema";
import {
  clientAddress,
  getTrackedComplaint,
  openTrackingLink,
} from "@/modules/complaints/public-service";

/** Opens a complaint from its private link. The token travels in the body, never in the address. */
export const POST = withApiHandler(async (request) => {
  const { token } = trackingLinkSchema.parse(await readJson(request));
  const session = await openTrackingLink(clientAddress(request), token);
  await writeSession(session);
  return apiSuccess({ data: await getTrackedComplaint(session), headers: NO_STORE });
});
