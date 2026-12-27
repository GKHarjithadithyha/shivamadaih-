import type { ReactNode } from "react";

import { Portal } from "@/components/site/portal";
import { getSiteFrame } from "@/modules/site/queries";

/** Sits above the page address, so the header, menu and footer stay in place between pages. */
export default async function PagesLayout({ children }: { children: ReactNode }) {
  return <Portal loaded={await getSiteFrame()}>{children}</Portal>;
}
