import type { Metadata } from "next";
import Link from "next/link";

import { ContentRow, StatusFilters } from "@/components/admin/content-row";
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { deleteNews, setNewsStatus } from "@/modules/news/actions";
import { listNews } from "@/modules/news/queries";

import { categoryLabel, NEWS_CATEGORIES } from "./news-form";

export const metadata: Metadata = { title: "News" };

export default async function NewsPage({ searchParams }: PageProps<"/admin/news">) {
  await requireStaffPage("cms:edit");
  const query = await searchParams;
  const filters = {
    search: textParam(query, "q"),
    status: textParam(query, "status"),
    category: textParam(query, "category"),
    page: pageParam(query),
  };
  const { items, total } = await listNews(filters);
  const active = Object.fromEntries(
    Object.entries({
      q: filters.search,
      status: filters.status,
      category: filters.category,
    }).filter(([, value]) => value),
  );

  return (
    <>
      <PageHeader
        title="News and announcements"
        description="Press coverage, announcements and videos."
      >
        <Link className="button" href="/admin/news/new">
          Add news
        </Link>
      </PageHeader>
      <StatusFilters search={filters.search} status={filters.status}>
        <select name="category" defaultValue={filters.category} aria-label="Category">
          <option value="">All categories</option>
          {NEWS_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </StatusFilters>
      {items.length === 0 ? (
        <EmptyState title={Object.keys(active).length ? "Nothing matches." : "No news yet."}>
          {Object.keys(active).length > 0 && <Link href="/admin/news">Clear filters</Link>}
        </EmptyState>
      ) : (
        <ul className="rows">
          {items.map((item) => (
            <ContentRow
              key={item.id}
              id={item.id}
              href={`/admin/news/${item.id}`}
              title={item.title_en ?? ""}
              titleKn={item.title_kn}
              status={item.publication_status}
              coverUrl={item.coverUrl}
              setStatus={setNewsStatus}
              remove={deleteNews}
            >
              <span>{categoryLabel(item.category)}</span>
              <span>{item.news_date}</span>
            </ContentRow>
          ))}
        </ul>
      )}
      <Pagination page={filters.page} total={total} params={active} />
    </>
  );
}
