import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";
import { NO_STORE, writeCitizen } from "@/modules/complaints/public-http";

export const POST = withApiHandler(async () => {
  await writeCitizen("", 0);
  return apiSuccess({ data: { phone: null }, headers: NO_STORE });
});
