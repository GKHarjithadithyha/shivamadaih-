import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { AuthenticationError } from "@/lib/utils/errors";
import { NO_STORE, readCitizen, readJson, writeSession } from "@/modules/complaints/public-http";
import { citizenOpenSchema } from "@/modules/complaints/public-schema";
import {
  citizenPhone,
  getTrackedComplaint,
  openCitizenComplaint,
} from "@/modules/complaints/public-service";

export const POST = withApiHandler(async (request) => {
  const { reference } = citizenOpenSchema.parse(await readJson(request));
  const phone = citizenPhone(await readCitizen());
  if (!phone) throw new AuthenticationError("Verify your mobile number first.");
  const session = await openCitizenComplaint(phone, reference);
  await writeSession(session);
  return apiSuccess({ data: await getTrackedComplaint(session), headers: NO_STORE });
});
