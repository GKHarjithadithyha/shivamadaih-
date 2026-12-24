import type { Metadata } from "next";
import Link from "next/link";

import { ContentRow, StatusFilters } from "@/components/admin/content-row";
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { deleteAlbum, setAlbumStatus } from "@/modules/albums/actions";
import { listAlbums } from "@/modules/albums/queries";

export const metadata: Metadata = { title: "Photo albums" };

export default async function AlbumsPage({ searchParams }: PageProps<"/admin/albums">) {
  await requireStaffPage("cms:edit");
  const query = await searchParams;
  const filters = {
    search: textParam(query, "q"),
    status: textParam(query, "status"),
    page: pageParam(query),
  };
  const { items, total } = await listAlbums(filters);
  const active = Object.fromEntries(
    Object.entries({ q: filters.search, status: filters.status }).filter(([, value]) => value),
  );

  return (
    <>
      <PageHeader title="Photo albums" description="Albums shown in the public gallery.">
        <Link className="button" href="/admin/albums/new">
          Add album
        </Link>
      </PageHeader>
      <StatusFilters search={filters.search} status={filters.status} />
      {items.length === 0 ? (
        <EmptyState title={Object.keys(active).length ? "Nothing matches." : "No albums yet."} />
      ) : (
        <ul className="rows">
          {items.map((item) => (
            <ContentRow
              key={item.id}
              id={item.id}
              href={`/admin/albums/${item.id}`}
              title={item.title_en ?? ""}
              titleKn={item.title_kn}
              status={item.publication_status}
              coverUrl={item.coverUrl}
              setStatus={setAlbumStatus}
              remove={deleteAlbum}
            >
              <span>
                {item.photoCount} {item.photoCount === 1 ? "photograph" : "photographs"}
              </span>
              {item.event_date && <span>{item.event_date}</span>}
            </ContentRow>
          ))}
        </ul>
      )}
      <Pagination page={filters.page} total={total} params={active} />
    </>
  );
}
