import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { Badge, DateTime, EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam, textParam } from "@/lib/utils/search-params";
import { contentVisibilitySchema } from "@/lib/validation/common";
import { deletePost, setPublicationStatus } from "@/modules/cms/actions";
import { listPosts } from "@/modules/cms/queries";
import { isSectionKey, SECTIONS } from "@/modules/cms/sections";

export async function generateMetadata({
  params,
}: PageProps<"/admin/[section]">): Promise<Metadata> {
  const { section } = await params;
  return { title: isSectionKey(section) ? SECTIONS[section].title : "Not found" };
}

export default async function SectionPage({ params, searchParams }: PageProps<"/admin/[section]">) {
  const { section } = await params;
  if (!isSectionKey(section)) notFound();
  await requireStaffPage("cms:edit");
  const query = await searchParams;
  const search = textParam(query, "q");
  const status = contentVisibilitySchema.safeParse(query.status).data ?? null;
  const page = pageParam(query);
  const { posts, total } = await listPosts({ section, search, status, page });
  const config = SECTIONS[section];

  return (
    <>
      <PageHeader title={config.title} description={config.description}>
        <Link className="button" href={`/admin/${section}/new`}>
          Add {config.singular}
        </Link>
      </PageHeader>
      <form className="filters" role="search">
        <input
          name="q"
          type="search"
          defaultValue={search}
          aria-label="Search titles"
          placeholder="Search titles"
        />
        <select name="status" defaultValue={status ?? ""} aria-label="Publication status">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" className="button button-secondary">
          Filter
        </button>
      </form>
      {posts.length === 0 ? (
        <EmptyState title={search || status || page > 1 ? "Nothing matches." : "Nothing here yet."}>
          {search || status || page > 1 ? (
            <Link href={`/admin/${section}`}>Show everything</Link>
          ) : (
            <Link href={`/admin/${section}/new`}>Add the first {config.singular}</Link>
          )}
        </EmptyState>
      ) : (
        <ul className="rows">
          {posts.map((post) => {
            const title = post.title_en ?? post.title_kn ?? "";
            const next = post.publication_status === "published" ? "draft" : "published";
            return (
              <li key={post.id} className="row">
                <div className="thumb">
                  {post.coverUrl && (
                    <Image src={post.coverUrl} alt="" fill sizes="96px" unoptimized />
                  )}
                </div>
                <div className="row-main">
                  <Link className="row-title" href={`/admin/${section}/${post.id}`}>
                    {title}
                  </Link>
                  {post.title_en && post.title_kn && <p lang="kn">{post.title_kn}</p>}
                  <p className="meta">
                    <Badge value={post.publication_status} />
                    {post.project_status && section === "upcoming-projects" && (
                      <Badge value={post.project_status} />
                    )}
                    {post.is_featured && <Badge value="featured" />}
                    <span>
                      {post.photoCount} {post.photoCount === 1 ? "photograph" : "photographs"}
                    </span>
                    <span>
                      Updated <DateTime value={post.updated_at} />
                    </span>
                  </p>
                </div>
                <div className="row-actions">
                  <Link className="button button-secondary" href={`/admin/${section}/${post.id}`}>
                    Edit<span className="visually-hidden"> {title}</span>
                  </Link>
                  {section === "upcoming-projects" && (
                    <Link
                      className="button button-secondary"
                      href={`/admin/${section}/${post.id}?complete=1`}
                    >
                      Mark as completed
                    </Link>
                  )}
                  <ActionForm
                    action={setPublicationStatus}
                    className="inline"
                    secondary
                    submitLabel={next === "published" ? "Publish" : "Unpublish"}
                    confirm={{
                      title: next === "published" ? "Publish this?" : "Unpublish this?",
                      body:
                        next === "published"
                          ? `“${title}” becomes visible to everyone.`
                          : `“${title}” disappears from the website and becomes a draft.`,
                    }}
                  >
                    <input type="hidden" name="id" value={post.id} />
                    <input type="hidden" name="status" value={next} />
                  </ActionForm>
                  <ActionForm
                    action={deletePost}
                    className="inline"
                    danger
                    submitLabel="Delete"
                    confirm={{
                      title: "Delete permanently?",
                      body: `“${title}” cannot be recovered. To only hide it, archive it instead. Its photographs stay in the media library.`,
                    }}
                  >
                    <input type="hidden" name="id" value={post.id} />
                  </ActionForm>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination
        page={page}
        total={total}
        params={{ ...(search && { q: search }), ...(status && { status }) }}
      />
    </>
  );
}
