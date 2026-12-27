import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { EventDetail } from "@/components/site/event-detail";
import { PageView } from "@/components/site/page-view";
import { PAGE, pageHref, pageName, resolveSlug } from "@/modules/site/pages";
import {
  type EventSection,
  getEventPage,
  getSettings,
  getSiteData,
  siteName,
} from "@/modules/site/queries";
import { pick } from "@/modules/site/types";

// Every visitor gets the same copy of a page, built on its first visit and renewed about once a
// minute. Read only published content here: no cookies, no session, nothing about one visitor.
export const revalidate = 60;
export const generateStaticParams = () => [];

interface Props {
  params: Promise<{ slug?: string[] }>;
}

async function route(params: Props["params"]): Promise<{ page: number; kn: boolean; event?: string }> {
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

/** The entry at a nested address, which resolveSlug allows in the two sections that have them. */
const entry = (page: number, slug: string) => getEventPage(page as EventSection, slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, kn, event } = await route(params);
  const org = pick(siteName(await getSettings()), kn);
  const base = {
    metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
    alternates: { languages: { kn: pageHref(page, true, event), en: pageHref(page, false, event) } },
  };
  if (event) {
    const found = await entry(page, event);
    if (!found) notFound();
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
        images: [found.cover?.url ?? "/mla-963.webp"],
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
    openGraph: { title, locale: kn ? "kn_IN" : "en_IN", images: ["/mla-963.webp"] },
  };
}

export default async function SitePage({ params }: Props) {
  const { page, event } = await route(params);
  if (event) {
    const found = await entry(page, event);
    // Not published, or never existed: the same page for both.
    if (!found) notFound();
    return <EventDetail event={found} />;
  }
  return <PageView page={page} loaded={await getSiteData(page)} />;
}
