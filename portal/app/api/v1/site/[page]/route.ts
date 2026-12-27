import { PAGE, SITE_PATHS } from "@/modules/site/pages";
import { getSiteData } from "@/modules/site/queries";

// Shared by every visitor and renewed about once a minute, like the pages: published content only.
export const revalidate = 60;
export const generateStaticParams = () => [];

/** What a public page shows, by page number, for a page that is already open (latest.ts). */
export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page: wanted } = await params;
  const page = SITE_PATHS.findIndex((_, number) => String(number) === wanted);
  if (page < 0 || page === PAGE.admin) return Response.json(null, { status: 404 });
  const readAt = Date.now();
  // No error answer of our own: when this throws, Next.js keeps serving the last good copy.
  return Response.json({ ...(await getSiteData(page)), readAt });
}
