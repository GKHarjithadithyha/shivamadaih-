import type { MetadataRoute } from "next";

import { PAGE, pageHref, SITE_PATHS } from "@/modules/site/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL || "http://localhost:3000";
  return SITE_PATHS.flatMap((_path, page) =>
    page === PAGE.admin
      ? []
      : [false, true].map((kn) => ({ url: new URL(pageHref(page, kn), base).href })),
  );
}
