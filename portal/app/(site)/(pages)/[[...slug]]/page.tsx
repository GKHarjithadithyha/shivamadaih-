import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

// Imported so its address changes with the file. metadataBase makes it absolute.
import shareImage from "@/assets/share.jpg";
import { EventDetail } from "@/components/site/event-detail";
import { PageView } from "@/components/site/page-view";
import { isEventSection, PAGE, pageHref, pageName, resolveSlug } from "@/modules/site/pages";
import { getEventPage, getSettings, getSiteData, siteName } from "@/modules/site/queries";
import { pick } from "@/modules/site/types";

// Every visitor gets the same copy of a page, built on its first visit and renewed about once a
// minute. Read only published content here: no cookies, no session, nothing about one visitor.
export const revalidate = 60;
export const generateStaticParams = () => [];

interface Props {
  params: Promise<{ slug?: string[] }>;
}

async function route(
  params: Props["params"],
): Promise<{ page: number; kn: boolean; event?: string }> {
  const { slug } = await params;
  // next.config.mjs shows this address at "/" until the visitor has a language.
  if (slug?.join("/") === "auto") {
    if ((await getSettings())?.default_language === "kn") redirect("/kn");
    return { page: PAGE.home, kn: false };
  }
  const target = resolveSlug(slug);
  if (!target) notFound();
  if (target.page === PAGE.admin) redirect("/admin");
  return target;
}

/** The published entry at a nested address. Not published, or never existed: the same 404 for both. */
async function entry(page: number, kn: boolean, slug: string) {
  const found = isEventSection(page) ? await getEventPage(page, slug) : null;
  if (found) return found;
  // A project keeps its slug when it is completed, so its old address leads to the finished work.
  if (page === PAGE.upcoming && (await getEventPage(PAGE.works, slug))) {
    redirect(pageHref(PAGE.works, kn, slug));
  }
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, kn, event } = await route(params);
  const org = pick(siteName(await getSettings()), kn);
  const share = { url: shareImage.src, width: 1200, height: 630, alt: org };
  const base = {
    metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
    alternates: {
      languages: { kn: pageHref(page, true, event), en: pageHref(page, false, event) },
    },
  };
  if (event) {
    const found = await entry(page, kn, event);
    const title = `${pick(found.title, kn)} | ${org}`;
    const description = pick(found.summary, kn) || pageName(page, kn);
    return {
      ...base,
      title,
      description,
      openGraph: {
        title,
        description,
        locale: kn ? "kn_IN" : "en_IN",
        images: [found.cover?.url ?? share],
      },
    };
  }
  const title = `${pageName(page, kn)} | ${org}`;
  return {
    ...base,
    title,
    description: kn
      ? "ಕ್ಷೇತ್ರದ ಅಭಿವೃದ್ಧಿ ಮತ್ತು ನಾಗರಿಕ ಸೇವೆಗಳು"
      : "Explore constituency development, community activities and citizen services.",
    openGraph: { title, locale: kn ? "kn_IN" : "en_IN", images: [share] },
  };
}

export default async function SitePage({ params }: Props) {
  const { page, kn, event } = await route(params);
  if (event) return <EventDetail event={await entry(page, kn, event)} />;
  return <PageView page={page} loaded={await getSiteData(page)} />;
}
