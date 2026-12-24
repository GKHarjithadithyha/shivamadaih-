import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualPreview } from "@/components/admin/content-row";
import { Badge, PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { deleteNews, setNewsStatus } from "@/modules/news/actions";
import { getNews } from "@/modules/news/queries";

import { NewsForm } from "../news-form";

export const metadata: Metadata = { title: "Edit news" };

export default async function EditNewsPage({ params }: PageProps<"/admin/news/[id]">) {
  await requireStaffPage("cms:edit");
  const item = await getNews((await params).id);
  if (!item) notFound();
  const next = item.publication_status === "published" ? "draft" : "published";

  return (
    <>
      <PageHeader title={item.title_en || item.title_kn || "News"}>
        <Badge value={item.publication_status} />
        <Link href="/admin/news">Back to news</Link>
      </PageHeader>
      <div className="split">
        <section className="card">
          <NewsForm item={item} />
        </section>
        <div>
          <section className="card">
            <h2>Visibility</h2>
            <div className="actions">
              <ActionForm
                action={setNewsStatus}
                submitLabel={next === "published" ? "Publish" : "Unpublish"}
              >
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="status" value={next} />
              </ActionForm>
              {item.publication_status !== "archived" && (
                <ActionForm action={setNewsStatus} secondary submitLabel="Archive">
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="status" value="archived" />
                </ActionForm>
              )}
              <ActionForm
                action={deleteNews}
                danger
                submitLabel="Delete"
                confirm={{
                  title: "Delete this news item?",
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
