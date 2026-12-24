import { apiSuccess, withApiHandler } from "@/lib/utils/api-response";

export const dynamic = "force-dynamic";

export const GET = withApiHandler(async () => {
  return apiSuccess({
    statusText: "healthy",
    headers: {
      "Cache-Control": "no-store",
    },
  });
});
