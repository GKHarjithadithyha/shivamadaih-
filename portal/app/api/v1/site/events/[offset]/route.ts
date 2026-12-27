import { EVENT_BATCH } from "@/modules/site/events";
import { getEventsPage } from "@/modules/site/queries";

// Shared by every visitor and renewed about once a minute, like the pages: published content only.
export const revalidate = 60;
export const generateStaticParams = () => [];

/**
 * One more batch of events for "Load more" on the Functions & Inaugurations page. The address holds
 * the number of events already shown. Only whole batches exist, so a visitor cannot ask for an
 * endless number of different answers.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ offset: string }> }) {
  const { offset } = await params;
  const start = /^[1-9]\d{0,5}$/.test(offset) ? Number(offset) : 0;
  if (!start || start % EVENT_BATCH) return Response.json(null, { status: 404 });
  return Response.json(await getEventsPage(start));
}
