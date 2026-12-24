import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import type { ActionResult } from "@/types/action";

import { ActionForm } from "./action-form";
import { Badge } from "./ui";

type Action = (form: FormData) => Promise<ActionResult>;

/** One row of a content list: title, status and the publish, archive and delete actions. */
export function ContentRow({
  id,
  href,
  title,
  titleKn,
  status,
  coverUrl,
  setStatus,
  remove,
  children,
}: {
  id: string;
  href: string;
  title: string;
  titleKn?: string | null;
  status: string;
  coverUrl?: string | null;
  setStatus: Action;
  remove: Action;
  children?: ReactNode;
}) {
  const next = status === "published" ? "draft" : "published";
  return (
    <li className="row">
      {coverUrl !== undefined && (
        <div className="thumb">
          {coverUrl && <Image src={coverUrl} alt="" fill sizes="96px" unoptimized />}
        </div>
      )}
      <div className="row-main">
        <Link className="row-title" href={href}>
          {title || titleKn}
        </Link>
        {title && titleKn && <p lang="kn">{titleKn}</p>}
        <p className="meta">
          <Badge value={status} />
          {children}
        </p>
      </div>
      <div className="row-actions">
        <Link className="button button-secondary" href={href}>
          Edit<span className="visually-hidden"> {title}</span>
        </Link>
        <ActionForm
          action={setStatus}
          className="inline"
          secondary
          submitLabel={next === "published" ? "Publish" : "Unpublish"}
          confirm={{
            title: next === "published" ? "Publish this?" : "Unpublish this?",
            body:
              next === "published"
                ? `“${title || titleKn}” becomes visible to everyone.`
                : `“${title || titleKn}” disappears from the website and becomes a draft.`,
          }}
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={next} />
        </ActionForm>
        {status === "archived" ? (
          <ActionForm
            action={setStatus}
            className="inline"
            secondary
            submitLabel="Restore to drafts"
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="draft" />
          </ActionForm>
        ) : (
          <ActionForm action={setStatus} className="inline" secondary submitLabel="Archive">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="archived" />
          </ActionForm>
        )}
        <ActionForm
          action={remove}
          className="inline"
          danger
          submitLabel="Delete"
          confirm={{
            title: "Delete this?",
            body: `“${title || titleKn}” is removed from the website and from this list. To only hide it, archive it instead.`,
          }}
        >
          <input type="hidden" name="id" value={id} />
        </ActionForm>
      </div>
    </li>
  );
}

/** Search and status filter shared by the content lists. */
export function StatusFilters({
  search,
  status,
  children,
}: {
  search: string;
  status: string;
  children?: ReactNode;
}) {
  return (
    <form className="filters" role="search">
      <input
        name="q"
        type="search"
        defaultValue={search}
        aria-label="Search titles"
        placeholder="Search titles"
      />
      <select name="status" defaultValue={status} aria-label="Publication status">
        <option value="">All statuses</option>
        <option value="draft">Draft</option>
        <option value="published">Published</option>
        <option value="archived">Archived</option>
      </select>
      {children}
      <button type="submit" className="button button-secondary">
        Filter
      </button>
    </form>
  );
}

/** The saved English and Kannada versions side by side, as visitors will read them. */
export function BilingualPreview({
  title,
  body,
  photoUrl,
}: {
  title: { en: string | null; kn: string | null };
  body: { en: string | null; kn: string | null };
  photoUrl?: string | null;
}) {
  return (
    <section className="card">
      <h2>Preview</h2>
      <p className="muted">The saved version. Save your changes to update it.</p>
      <div className="preview-grid">
        {(["en", "kn"] as const).map((language) => (
          <article key={language} lang={language} className="preview">
            <p className="office-label">{language === "en" ? "English" : "ಕನ್ನಡ"}</p>
            {photoUrl && (
              <div className="photo-frame">
                <Image src={photoUrl} alt="" fill sizes="400px" unoptimized />
              </div>
            )}
            <h3>{title[language] || <span className="muted">No title in this language</span>}</h3>
            <p className="prewrap">{body[language]}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
