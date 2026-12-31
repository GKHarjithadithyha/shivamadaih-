import type { ReactNode } from "react";

import { Portal } from "@/components/site/portal";
import { getSiteFrame } from "@/modules/site/queries";

/** Sits above the page address, so the header, menu and footer stay in place between pages. */
export default async function PagesLayout({ children }: { children: ReactNode }) {
  // Share one India calendar year across server rendering and browser hydration.
  const year = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format();
  return (
    <Portal loaded={await getSiteFrame()} year={year}>
      {children}
    </Portal>
  );
}
