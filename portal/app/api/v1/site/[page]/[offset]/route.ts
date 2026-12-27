import { EVENT_BATCH } from "@/modules/site/events";
import { PAGE } from "@/modules/site/pages";
import { type EventSection, getEventsPage } from "@/modules/site/queries";

// Shared by every visitor and renewed about once a minute, like the pages: published content only.
export const revalidate = 60;
export const generateStaticParams = () => [];

const SECTIONS = new Map<string, EventSection>([
  ["events", PAGE.inaugurations],
  ["works", PAGE.works],
]);

/**
 * One more batch for "Load more" on the Functions & Inaugurations and Completed Works pages:
 * /api/v1/site/events/12, /api/v1/site/works/12. The number is how many are already shown. Only
 * whole batches exist, so a visitor cannot ask for an endless number of different answers.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string; offset: string }> },
) {
  const { page, offset } = await params;
  const section = SECTIONS.get(page);
  const start = /^[1-9]\d{0,5}$/.test(offset) ? Number(offset) : 0;
  if (!section || !start || start % EVENT_BATCH) return Response.json(null, { status: 404 });
  return Response.json(await getEventsPage(section, start));
}
