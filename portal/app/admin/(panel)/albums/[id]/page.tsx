import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { AlbumEditor } from "@/components/admin/album-editor";
import { BilingualPreview } from "@/components/admin/content-row";
import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { deleteAlbum, setAlbumStatus } from "@/modules/albums/actions";
import { getAlbum } from "@/modules/albums/queries";

export const metadata: Metadata = { title: "Edit album" };

export default async function EditAlbumPage({ params }: PageProps<"/admin/albums/[id]">) {
  await requireStaffPage("cms:edit");
  const album = await getAlbum((await params).id);
  if (!album) notFound();
  const cover = album.photos.find((photo) => photo.id === album.cover_image_id) ?? album.photos[0];

  return (
    <>
      <PageHeader title={album.title_en || album.title_kn || "Album"}>
        <Link href="/admin/albums">Back to albums</Link>
        {album.publication_status !== "archived" && (
          <ActionForm action={setAlbumStatus} secondary submitLabel="Archive">
            <input type="hidden" name="id" value={album.id} />
            <input type="hidden" name="status" value="archived" />
          </ActionForm>
        )}
        <ActionForm
          action={deleteAlbum}
          danger
          submitLabel="Delete"
          confirm={{
            title: "Delete this album?",
            body: "The album is removed. Its photographs stay in the media library.",
          }}
        >
          <input type="hidden" name="id" value={album.id} />
        </ActionForm>
      </PageHeader>
      <AlbumEditor album={album} />
      <BilingualPreview
        title={{ en: album.title_en, kn: album.title_kn }}
        body={{ en: album.description_en, kn: album.description_kn }}
        photoUrl={cover?.url}
      />
    </>
  );
}
