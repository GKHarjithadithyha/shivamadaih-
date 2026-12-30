"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function Pending() {
  return useLinkStatus().pending ? <i className="pending" hidden /> : null;
}

/**
 * A link inside the site: opens the page without loading the whole site again. The browser shows
 * no progress for that, so a line under the header moves while a page is not ready yet (nav.css).
 *
 * A page is fetched once its link is on the screen, so a tap shows it at once. Next.js does this by
 * default only for pages made during the build; ours are made on the first visit.
 */
export function SiteLink({ children, prefetch = true, ...link }: ComponentProps<typeof Link>) {
  return (
    <Link prefetch={prefetch} {...link}>
      {children}
      <Pending />
    </Link>
  );
}
