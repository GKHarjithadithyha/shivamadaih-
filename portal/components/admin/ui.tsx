import Link from "next/link";
import type { ReactNode } from "react";

import { APP_CONFIG } from "@/config/app";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children}
    </div>
  );
}

const TONES: Record<string, string> = {
  published: "green",
  resolved: "green",
  completed: "green",
  closed: "grey",
  archived: "grey",
  draft: "amber",
  received: "amber",
  reopened: "red",
  urgent: "red",
  high: "amber",
};

/** A status in words; the colour only repeats it. */
export function Badge({ value, label }: { value: string; label?: string }) {
  const text = label ?? value.replaceAll("_", " ");
  return (
    <span className={`badge badge-${TONES[value] ?? "blue"}`}>
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
  );
}

export function Pagination({
  page,
  total,
  params,
}: {
  page: number;
  total: number;
  params: Record<string, string>;
}) {
  const pages = Math.ceil(total / APP_CONFIG.pagination.defaultLimit);
  if (pages <= 1) return null;
  const href = (target: number) =>
    `?${new URLSearchParams({ ...params, page: String(target) }).toString()}`;
  return (
    <nav className="pagination" aria-label="Pages">
      {page > 1 && (
        <Link className="button button-secondary" href={href(page - 1)}>
          Previous
        </Link>
      )}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link className="button button-secondary" href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}

const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function DateTime({ value }: { value: string }) {
  return <time dateTime={value}>{DATE_TIME.format(new Date(value))}</time>;
}
