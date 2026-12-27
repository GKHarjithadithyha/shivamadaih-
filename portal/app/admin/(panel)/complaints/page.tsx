import type { Metadata } from "next";
import Link from "next/link";

import { Badge, DateTime, EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { COMPLAINT_STATUSES, LEGACY_COMPLAINT_STATUSES } from "@/constants";
import { hasAnyRole } from "@/lib/auth/permissions";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { uuidSchema } from "@/lib/validation/common";
import {
  getUnassignedQueue,
  listCategories,
  listComplaints,
  listDepartments,
} from "@/modules/complaints/queries";
import { statusLabel } from "@/modules/complaints/workflow";

export const metadata: Metadata = { title: "Complaints" };

export default async function ComplaintsPage({ searchParams }: PageProps<"/admin/complaints">) {
  const staff = await requireStaffPage("complaints:read_assigned");
  const isAdmin = hasAnyRole(staff.roles, ["super_admin"]);
  const query = await searchParams;
  const status = textParam(query, "status");
  const known = ["pending", "finished", ...COMPLAINT_STATUSES].includes(status);
  const filters = {
    search: textParam(query, "q"),
    status: known ? status : "",
    category: uuidSchema.safeParse(query.category).data ?? "",
    department: uuidSchema.safeParse(query.department).data ?? "",
    page: pageParam(query),
  };
  const [{ complaints, total }, categories, departments, queue] = await Promise.all([
    listComplaints(filters),
    listCategories(),
    listDepartments(),
    isAdmin ? [] : getUnassignedQueue(),
  ]);
  const active = Object.fromEntries(
    Object.entries({
      q: filters.search,
      status: filters.status,
      category: filters.category,
      department: filters.department,
    }).filter(([, value]) => value),
  );
  const categoryNames = new Map(categories.map((item) => [item.id, item.name_en]));

  return (
    <>
      <PageHeader
        title="Complaints"
        description={isAdmin ? "All complaints." : "Complaints assigned to you."}
      >
        {isAdmin && (
          <details className="export">
            <summary>Export report</summary>
            <form method="get" action="/api/v1/admin/complaints/export" className="form">
              <div className="columns">
                <div className="field">
                  <label htmlFor="export-from">From</label>
                  <input id="export-from" name="from" type="date" required />
                </div>
                <div className="field">
                  <label htmlFor="export-to">To</label>
                  <input id="export-to" name="to" type="date" required />
                </div>
              </div>
              <p className="hint">
                A CSV of numbers, categories, departments, statuses and dates. It contains no names,
                phone numbers, addresses or descriptions.
              </p>
              <button type="submit" className="button button-secondary">
                Download CSV
              </button>
            </form>
          </details>
        )}
      </PageHeader>
      <form className="filters" role="search">
        <input
          name="q"
          type="search"
          defaultValue={filters.search}
          aria-label="Search complaints"
          placeholder="Number, name, phone or landmark"
        />
        <select name="status" defaultValue={filters.status} aria-label="Status">
          <option value="">All statuses</option>
          <option value="pending">Pending (all open)</option>
          <option value="finished">Resolved or closed</option>
          {COMPLAINT_STATUSES.filter((value) => !LEGACY_COMPLAINT_STATUSES.includes(value)).map(
            (value) => (
              <option key={value} value={value}>
                {statusLabel(value)}
              </option>
            ),
          )}
          <optgroup label="Earlier statuses">
            {LEGACY_COMPLAINT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {statusLabel(value)}
              </option>
            ))}
          </optgroup>
        </select>
        <select name="category" defaultValue={filters.category} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name_en}
            </option>
          ))}
        </select>
        <select name="department" defaultValue={filters.department} aria-label="Department">
          <option value="">All departments</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name_en}
            </option>
          ))}
        </select>
        <button type="submit" className="button button-secondary">
          Filter
        </button>
      </form>
      {complaints.length === 0 ? (
        <EmptyState
          title={Object.keys(active).length > 0 ? "Nothing matches." : "No complaints to show."}
        >
          {Object.keys(active).length > 0 && <Link href="/admin/complaints">Clear filters</Link>}
        </EmptyState>
      ) : (
        <ul className="rows">
          {complaints.map((item) => (
            <li key={item.id} className="row">
              <div className="row-main">
                <Link className="row-title" href={`/admin/complaints/${item.id}`}>
                  {item.complaint_number}
                </Link>
                <p>
                  {item.complaint_categories?.name_en}
                  {item.departments && `, ${item.departments.name_en}`}
                </p>
                <p className="meta">
                  <Badge value={item.status} label={statusLabel(item.status)} />
                  {item.closure_type && <Badge value="closed" label={item.closure_type} />}
                  {item.priority !== "normal" && (
                    <Badge value={item.priority} label={`${item.priority} priority`} />
                  )}
                  <span>
                    Received <DateTime value={item.created_at} />
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={filters.page} total={total} params={active} />
      {queue.length > 0 && (
        <section className="card">
          <h2>Unassigned complaints</h2>
          <p className="muted">The super admin handles these. Citizen details are hidden.</p>
          <ul className="activity">
            {queue.map((item) => (
              <li key={item.id}>
                <span>
                  {item.complaint_number}, {categoryNames.get(item.category_id)}
                </span>
                <Badge value={item.status} label={statusLabel(item.status)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
