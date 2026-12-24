import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";

import { NewsForm } from "../news-form";

export const metadata: Metadata = { title: "Add news" };

export default async function NewNewsPage() {
  await requireStaffPage("cms:edit");
  return (
    <>
      <PageHeader
        title="Add news"
        description="It is saved as a draft. Publish it from the next page."
      />
      <section className="card">
        <NewsForm item={null} />
      </section>
    </>
  );
}
