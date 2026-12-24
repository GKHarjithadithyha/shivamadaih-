import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PostEditor } from "@/components/admin/post-editor";
import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { listTags } from "@/modules/cms/queries";
import { isSectionKey, SECTIONS } from "@/modules/cms/sections";

export const metadata: Metadata = { title: "Add content" };

export default async function NewPostPage({ params }: PageProps<"/admin/[section]/new">) {
  const { section } = await params;
  if (!isSectionKey(section)) notFound();
  await requireStaffPage("cms:edit");
  return (
    <>
      <PageHeader title={`Add ${SECTIONS[section].singular}`} />
      <PostEditor section={section} post={null} tags={await listTags()} />
    </>
  );
}
