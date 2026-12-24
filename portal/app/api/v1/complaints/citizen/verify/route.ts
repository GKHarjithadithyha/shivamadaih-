import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readJson, writeCitizen } from "@/modules/complaints/public-http";
import { citizenVerifySchema } from "@/modules/complaints/public-schema";
import {
  CITIZEN_SECONDS,
  clientAddress,
  verifyCitizenCode,
} from "@/modules/complaints/public-service";

export const POST = withApiHandler(async (request) => {
  const { phone, code, challenge } = citizenVerifySchema.parse(await readJson(request));
  const token = await verifyCitizenCode(clientAddress(request), phone, code, challenge);
  await writeCitizen(token, CITIZEN_SECONDS);
  return apiSuccess({ data: { phone }, headers: NO_STORE });
});
