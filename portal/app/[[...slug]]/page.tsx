import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { Portal } from "@/components/site/portal";
import { PAGE, pageHref, pageName, resolveSlug } from "@/modules/site/pages";
import { getSettings, getSiteData, siteName } from "@/modules/site/queries";
import { pick } from "@/modules/site/types";

// Always read from the database, so changes made in the admin panel show at once.
export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug?: string[] }>;
}

async function route(params: Props["params"]) {
  const target = resolveSlug((await params).slug);
  if (!target) notFound();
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
  const { page, kn } = await route(params);
  if (page === PAGE.admin) redirect("/admin");
  if (page === PAGE.home && !kn) {
    // The visitor's last choice wins over the default language set in the admin panel.
    const chosen = (await cookies()).get("site_lang")?.value;
    if ((chosen ?? (await getSettings())?.default_language) === "kn") redirect("/kn");
  }
  return <Portal page={page} initialKn={kn} data={await getSiteData(page)} />;
}
