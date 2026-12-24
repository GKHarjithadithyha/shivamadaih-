import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readJson, readSession } from "@/modules/complaints/public-http";
import { respondRequestSchema } from "@/modules/complaints/public-schema";
import { getTrackedComplaint, respondToComplaint } from "@/modules/complaints/public-service";

/** Feedback on a finished complaint, or a request to reopen it. */
export const POST = withApiHandler(async (request) => {
  const session = await readSession();
  await respondToComplaint(session, respondRequestSchema.parse(await readJson(request)));
  return apiSuccess({ data: await getTrackedComplaint(session), headers: NO_STORE });
});
