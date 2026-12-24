import type { Metadata } from "next";
import Image from "next/image";

import Link from "next/link";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, SelectField } from "@/components/admin/fields";
import { PhotoUploader } from "@/components/admin/photo-uploader";
import { Badge, DateTime, EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { deleteMedia, reviewMedia, updateAltText } from "@/modules/media/actions";
import { listMedia } from "@/modules/media/queries";

export const metadata: Metadata = { title: "Media library" };

const MEDIA_CATEGORIES = [
  { value: "development_work", label: "Development work" },
  { value: "function_inauguration", label: "Function or inauguration" },
  { value: "public_meeting", label: "Public meeting" },
  { value: "portrait", label: "Portrait" },
  { value: "document", label: "Document" },
  { value: "general", label: "General" },
];
const APPROVAL = [
  { value: "pending", label: "Needs review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await requireStaffPage("media:manage");
  const query = await searchParams;
  const search = textParam(query, "q");
  const category = textParam(query, "category");
  const approval = textParam(query, "approval");
  const page = pageParam(query);
  const { items, total } = await listMedia({ search, page, category, approval });
  const active = Object.fromEntries(
    Object.entries({ q: search, category, approval }).filter(([, value]) => value),
  );
  return (
    <>
      <PageHeader
        title="Media library"
        description="Every public photograph. Uploads are compressed and their location data is removed."
      />
      <section className="card">
        <h2>Upload photographs</h2>
        <PhotoUploader url="/api/v1/admin/media" bucket="public-portfolio" />
      </section>
      <form className="filters" role="search">
        <input
          name="q"
          type="search"
          defaultValue={search}
          aria-label="Search photographs"
          placeholder="Search file name or description"
        />
        <select name="category" defaultValue={category} aria-label="Category">
          <option value="">All categories</option>
          {MEDIA_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <select name="approval" defaultValue={approval} aria-label="Approval">
          <option value="">Any approval</option>
          {APPROVAL.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <button type="submit" className="button button-secondary">
          Filter
        </button>
      </form>
      {items.length === 0 ? (
        <EmptyState title={Object.keys(active).length ? "Nothing matches." : "No photographs yet."}>
          {Object.keys(active).length > 0 && <Link href="/admin/media">Clear filters</Link>}
        </EmptyState>
      ) : (
        <ul className="media-grid">
          {items.map((item) => (
            <li key={item.id} className="card">
              <a className="photo-frame" href={item.url} target="_blank" rel="noreferrer">
                <Image
                  src={item.url}
                  alt={item.alt_text_en ?? item.original_filename}
                  fill
                  sizes="280px"
                  unoptimized
                />
              </a>
              <p className="file-name">{item.original_filename}</p>
              <p className="meta">
                <span>
                  {item.width}×{item.height}, {Math.ceil(item.file_size / 1024)} KB
                </span>
                <span>
                  <DateTime value={item.created_at} />
                </span>
                <Badge
                  value={
                    item.approval_status === "approved"
                      ? "published"
                      : item.approval_status === "rejected"
                        ? "urgent"
                        : "draft"
                  }
                  label={APPROVAL.find((option) => option.value === item.approval_status)?.label}
                />
                {item.category && (
                  <span>
                    {MEDIA_CATEGORIES.find((option) => option.value === item.category)?.label}
                  </span>
                )}
                <span>
                  {item.usage.total > 0 ? `Used ${item.usage.total} time(s)` : "Not used"}
                </span>
              </p>
              <details>
                <summary>Review, describe or delete</summary>
                <ActionForm action={reviewMedia} submitLabel="Save review" secondary>
                  <input type="hidden" name="id" value={item.id} />
                  <SelectField
                    label="Category"
                    name="category"
                    empty="None"
                    defaultValue={item.category}
                    options={MEDIA_CATEGORIES}
                  />
                  <SelectField
                    label="Approval"
                    name="approval_status"
                    required
                    defaultValue={item.approval_status}
                    options={APPROVAL}
                  />
                  <p className="hint">Only approved photographs appear on the public website.</p>
                </ActionForm>
                <ActionForm action={updateAltText} submitLabel="Save details" secondary>
                  <input type="hidden" name="id" value={item.id} />
                  <BilingualField
                    label="Description"
                    name="alt_text"
                    values={item}
                    maxLength={300}
                  />
                  <BilingualField label="Place" name="location" values={item} maxLength={300} />
                  <p className="hint">The place shows on the photograph on the public website.</p>
                </ActionForm>
                <ActionForm
                  action={deleteMedia}
                  danger
                  submitLabel="Delete permanently"
                  confirm={{
                    title: "Delete this photograph permanently?",
                    body: "The file is erased and cannot be recovered. A photograph that is still used cannot be deleted.",
                  }}
                >
                  <input type="hidden" name="id" value={item.id} />
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={total} params={active} />
    </>
  );
}
