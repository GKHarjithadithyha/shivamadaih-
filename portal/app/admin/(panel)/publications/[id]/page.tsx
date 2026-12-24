import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualPreview } from "@/components/admin/content-row";
import { PdfUploader } from "@/components/admin/pdf-uploader";
import { Badge, PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { deletePublication, setPublicationStatus } from "@/modules/publications/actions";
import { getPublication } from "@/modules/publications/queries";

import { PublicationForm } from "../publication-form";

export const metadata: Metadata = { title: "Edit publication" };

export default async function EditPublicationPage({
  params,
}: PageProps<"/admin/publications/[id]">) {
  await requireStaffPage("publications:manage");
  const item = await getPublication((await params).id);
  if (!item) notFound();
  const next = item.publication_status === "published" ? "draft" : "published";

  return (
    <>
      <PageHeader title={item.title_en || item.title_kn || "Publication"}>
        <Badge value={item.publication_status} />
        <Link href="/admin/publications">Back to publications</Link>
      </PageHeader>
      <div className="split">
        <section className="card">
          <PublicationForm item={item} />
        </section>
        <div>
          <section className="card">
            <h2>PDF</h2>
            {item.pdfUrl ? (
              <p>
                <a href={item.pdfUrl} target="_blank" rel="noreferrer">
                  {item.pdf_original_filename ?? "Open the PDF"}
                </a>
                {item.pdf_file_size && (
                  <span className="muted"> ({Math.ceil(item.pdf_file_size / 1024)} KB)</span>
                )}
              </p>
            ) : (
              <p className="muted">No PDF yet.</p>
            )}
            <p className="muted">Downloaded {item.download_count} times.</p>
            <PdfUploader url={`/api/v1/admin/publications/${item.id}/pdf`} current={item.pdfUrl} />
          </section>
          <section className="card">
            <h2>Visibility</h2>
            <div className="actions">
              {next === "published" && !item.pdfUrl ? (
                <p className="muted">Upload the PDF to publish this.</p>
              ) : (
                <ActionForm
                  action={setPublicationStatus}
                  submitLabel={next === "published" ? "Publish" : "Unpublish"}
                >
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="status" value={next} />
                </ActionForm>
              )}
              {item.publication_status !== "archived" && (
                <ActionForm action={setPublicationStatus} secondary submitLabel="Archive">
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="status" value="archived" />
                </ActionForm>
              )}
              <ActionForm
                action={deletePublication}
                danger
                submitLabel="Delete"
                confirm={{
                  title: "Delete this publication?",
                  body: "It is removed from the website and from the list. To only hide it, archive it instead.",
                }}
              >
                <input type="hidden" name="id" value={item.id} />
              </ActionForm>
            </div>
          </section>
          <BilingualPreview
            title={{ en: item.title_en, kn: item.title_kn }}
            body={{ en: item.description_en, kn: item.description_kn }}
            photoUrl={item.cover?.url}
          />
        </div>
      </div>
    </>
  );
}
