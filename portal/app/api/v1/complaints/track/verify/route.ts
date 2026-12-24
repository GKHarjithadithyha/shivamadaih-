import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readJson, writeSession } from "@/modules/complaints/public-http";
import { verifyRequestSchema } from "@/modules/complaints/public-schema";
import {
  clientAddress,
  getTrackedComplaint,
  verifyTracking,
} from "@/modules/complaints/public-service";

/** Checks the code and opens a 15-minute session for that one complaint. */
export const POST = withApiHandler(async (request) => {
  const { challenge, code } = verifyRequestSchema.parse(await readJson(request));
  const session = await verifyTracking(clientAddress(request), challenge, code);
  await writeSession(session);
  return apiSuccess({ data: await getTrackedComplaint(session), headers: NO_STORE });
});
