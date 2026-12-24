import type { Metadata } from "next";
import Link from "next/link";

import { ContentRow, StatusFilters } from "@/components/admin/content-row";
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { deletePublication, setPublicationStatus } from "@/modules/publications/actions";
import { listPublications } from "@/modules/publications/queries";

export const metadata: Metadata = { title: "Publications" };

export default async function PublicationsPage({ searchParams }: PageProps<"/admin/publications">) {
  await requireStaffPage("publications:manage");
  const query = await searchParams;
  const filters = {
    search: textParam(query, "q"),
    status: textParam(query, "status"),
    page: pageParam(query),
  };
  const { items, total } = await listPublications(filters);
  const active = Object.fromEntries(
    Object.entries({ q: filters.search, status: filters.status }).filter(([, value]) => value),
  );

  return (
    <>
      <PageHeader
        title="Publications"
        description="The Kannada book and other publications with their PDF."
      >
        <Link className="button" href="/admin/publications/new">
          Add publication
        </Link>
      </PageHeader>
      <StatusFilters search={filters.search} status={filters.status} />
      {items.length === 0 ? (
        <EmptyState
          title={Object.keys(active).length ? "Nothing matches." : "No publications yet."}
        />
      ) : (
        <ul className="rows">
          {items.map((item) => (
            <ContentRow
              key={item.id}
              id={item.id}
              href={`/admin/publications/${item.id}`}
              title={item.title_en ?? ""}
              titleKn={item.title_kn}
              status={item.publication_status}
              coverUrl={item.coverUrl}
              setStatus={setPublicationStatus}
              remove={deletePublication}
            >
              <span>{item.language === "kn" ? "Kannada" : "English"}</span>
              <span>{item.pdf_storage_path ? "PDF attached" : "No PDF yet"}</span>
              <span>{item.download_count} downloads</span>
            </ContentRow>
          ))}
        </ul>
      )}
      <Pagination page={filters.page} total={total} params={active} />
    </>
  );
}
