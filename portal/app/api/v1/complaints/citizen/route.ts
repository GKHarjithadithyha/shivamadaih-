import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, readCitizen, readJson } from "@/modules/complaints/public-http";
import { citizenCodeSchema } from "@/modules/complaints/public-schema";
import {
  citizenPhone,
  clientAddress,
  listCitizenComplaints,
  startCitizenCode,
} from "@/modules/complaints/public-service";

/** Sends a sign-in code. */
export const POST = withApiHandler(async (request) => {
  const { phone } = citizenCodeSchema.parse(await readJson(request));
  const data = await startCitizenCode(clientAddress(request), phone);
  return apiSuccess({ data, headers: NO_STORE });
});

/** Who is signed in, and that mobile number's complaints. */
export const GET = withApiHandler(async () => {
  const phone = citizenPhone(await readCitizen());
  const data = { phone, complaints: phone ? await listCitizenComplaints(phone) : [] };
  return apiSuccess({ data, headers: NO_STORE });
});
