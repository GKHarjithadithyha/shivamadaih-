import type { Metadata } from "next";

import { AlbumEditor } from "@/components/admin/album-editor";
import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Add album" };

export default async function NewAlbumPage() {
  await requireStaffPage("cms:edit");
  return (
    <>
      <PageHeader title="Add album" />
      <AlbumEditor album={null} />
    </>
  );
}
