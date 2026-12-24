import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Badge, EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { listProjectArchive } from "@/modules/cms/queries";
import { sectionForPost } from "@/modules/cms/sections";

export const metadata: Metadata = { title: "Project archive" };

const STAGES = [
  ["proposed", "Proposed"],
  ["approved", "Approved"],
  ["upcoming", "Upcoming"],
  ["in_progress", "In progress"],
  ["completed", "Completed"],
] as const;

const RUPEES = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default async function ArchivePage({ searchParams }: PageProps<"/admin/archive">) {
  await requireStaffPage("cms:edit");
  const query = await searchParams;
  const filters = {
    search: textParam(query, "q"),
    stage: textParam(query, "stage"),
    page: pageParam(query),
  };
  const { items, total } = await listProjectArchive(filters);
  const active = Object.fromEntries(
    Object.entries({ q: filters.search, stage: filters.stage }).filter(([, value]) => value),
  );

  return (
    <>
      <PageHeader
        title="Project archive"
        description="Every development work at every stage. A completed project keeps its record and appears once."
      >
        <Link className="button" href="/admin/upcoming-projects/new">
          Add project
        </Link>
      </PageHeader>
      <form className="filters" role="search">
        <input
          name="q"
          type="search"
          defaultValue={filters.search}
          aria-label="Search projects"
          placeholder="Search titles or locations"
        />
        <select name="stage" defaultValue={filters.stage} aria-label="Stage">
          <option value="">All stages</option>
          {STAGES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className="button button-secondary">
          Filter
        </button>
      </form>
      {items.length === 0 ? (
        <EmptyState title={Object.keys(active).length ? "Nothing matches." : "No projects yet."}>
          {Object.keys(active).length > 0 && <Link href="/admin/archive">Clear filters</Link>}
        </EmptyState>
      ) : (
        <ul className="rows">
          {items.map((item) => {
            const href = `/admin/${sectionForPost(item)}/${item.id}`;
            return (
              <li key={item.id} className="row">
                <div className="thumb">
                  {item.coverUrl && (
                    <Image src={item.coverUrl} alt="" fill sizes="96px" unoptimized />
                  )}
                </div>
                <div className="row-main">
                  <Link className="row-title" href={href}>
                    {item.title_en || item.title_kn}
                  </Link>
                  {item.title_en && item.title_kn && <p lang="kn">{item.title_kn}</p>}
                  <p className="meta">
                    <Badge value={item.project_status ?? "upcoming"} />
                    <Badge value={item.publication_status} />
                    {item.location_en && <span>{item.location_en}</span>}
                    {item.start_date && <span>Started {item.start_date}</span>}
                    {item.completion_date && <span>Completed {item.completion_date}</span>}
                    {item.budget !== null && <span>{RUPEES.format(Number(item.budget))}</span>}
                  </p>
                </div>
                <div className="row-actions">
                  <Link className="button button-secondary" href={href}>
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={filters.page} total={total} params={active} />
    </>
  );
}
