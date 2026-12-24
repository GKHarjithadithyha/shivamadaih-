import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";

import { PublicationForm } from "../publication-form";

export const metadata: Metadata = { title: "Add publication" };

export default async function NewPublicationPage() {
  await requireStaffPage("publications:manage");
  return (
    <>
      <PageHeader
        title="Add publication"
        description="Save it first. You can then upload the PDF and publish it."
      />
      <section className="card">
        <PublicationForm item={null} />
      </section>
    </>
  );
}
