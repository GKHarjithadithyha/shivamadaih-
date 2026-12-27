import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PageView } from "@/components/site/page-view";
import { PAGE, pageHref, pageName, resolveSlug } from "@/modules/site/pages";
import { getSettings, getSiteData, siteName } from "@/modules/site/queries";
import { pick } from "@/modules/site/types";

// Every visitor gets the same copy of a page, built on its first visit and renewed about once a
// minute. Read only published content here: no cookies, no session, nothing about one visitor.
export const revalidate = 60;
export const generateStaticParams = () => [];

interface Props {
  params: Promise<{ slug?: string[] }>;
}

async function route(params: Props["params"]) {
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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page, kn } = await route(params);
  const title = `${pageName(page, kn)} | ${pick(siteName(await getSettings()), kn)}`;
  return {
    metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
    title,
    description: kn
      ? "ಕ್ಷೇತ್ರದ ಅಭಿವೃದ್ಧಿ ಮತ್ತು ನಾಗರಿಕ ಸೇವೆಗಳು"
      : "Explore constituency development, community activities and citizen services.",
    alternates: { languages: { kn: pageHref(page, true), en: pageHref(page, false) } },
    openGraph: { title, locale: kn ? "kn_IN" : "en_IN", images: ["/mla-963.webp"] },
  };
}

export default async function SitePage({ params }: Props) {
  const { page } = await route(params);
  return <PageView page={page} loaded={await getSiteData(page)} />;
}
