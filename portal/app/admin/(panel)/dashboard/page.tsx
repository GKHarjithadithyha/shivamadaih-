import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Images,
  Inbox,
  Layers,
  PartyPopper,
  Plus,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { DateTime, EmptyState, PageHeader } from "@/components/admin/ui";
import { hasPermission } from "@/lib/auth/permissions";
import { requireStaffPage } from "@/lib/auth/staff";
import { getDashboard } from "@/modules/dashboard/queries";
import { listMedia } from "@/modules/media/queries";

export const metadata: Metadata = { title: "Dashboard" };

const CONTENT_CARDS = [
  { label: "Completed works", href: "/admin/works", icon: Layers },
  { label: "Upcoming projects", href: "/admin/upcoming-projects", icon: CalendarClock },
  { label: "Functions and inaugurations", href: "/admin/events", icon: PartyPopper },
  { label: "Public meetings", href: "/admin/public-meetings", icon: UsersRound },
];
const COMPLAINT_CARDS = [
  { label: "Received complaints", href: "/admin/complaints", icon: Inbox },
  { label: "Pending complaints", href: "/admin/complaints?status=pending", icon: Clock },
  { label: "Resolved complaints", href: "/admin/complaints?status=finished", icon: CheckCircle2 },
];

export default async function DashboardPage() {
  const staff = await requireStaffPage("dashboard:view");
  const canEdit = hasPermission(staff.roles, "cms:edit");
  const canMedia = hasPermission(staff.roles, "media:manage");
  const canCases = hasPermission(staff.roles, "complaints:read_assigned");
  const [{ content, cases, activity }, media] = await Promise.all([
    getDashboard(staff),
    canMedia ? listMedia({ search: "", page: 1 }) : null,
  ]);
  const cards = [
    ...(media
      ? [{ label: "Photographs", href: "/admin/media", icon: Images, value: media.total }]
      : []),
    ...(content ?? []).map((value, index) => ({ ...CONTENT_CARDS[index]!, value })),
    ...(cases ?? []).map((value, index) => ({ ...COMPLAINT_CARDS[index]!, value })),
  ];

  return (
    <>
      <PageHeader title="Dashboard" description={`Signed in as ${staff.name}.`}>
        {canEdit && (
          <Link className="button" href="/admin/works/new">
            <Plus size={18} aria-hidden /> New post
          </Link>
        )}
        {canCases && (
          <Link className="button button-secondary" href="/admin/complaints">
            <Inbox size={18} aria-hidden /> Open inbox
          </Link>
        )}
      </PageHeader>
      <ul className="stats">
        {cards.map(({ label, href, icon: Icon, value }) => (
          <li key={label}>
            <Link href={href}>
              <span>
                {label}
                <Icon size={17} aria-hidden />
              </span>
              <strong>{value}</strong>
            </Link>
          </li>
        ))}
      </ul>
      {media && (
        <section className="card">
          <div className="card-title">
            <h2>Recent media</h2>
            <Link href="/admin/media">
              Media library <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
          {media.items.length === 0 ? (
            <EmptyState title="No photographs yet." />
          ) : (
            <ul className="recent-media">
              {media.items.slice(0, 4).map((item) => (
                <li key={item.id}>
                  <a className="photo-frame" href={item.url} target="_blank" rel="noreferrer">
                    <Image
                      src={item.url}
                      alt={item.alt_text_en ?? item.original_filename}
                      fill
                      sizes="(max-width: 700px) 45vw, 280px"
                      unoptimized
                    />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section className="card">
        <h2>Recent activity</h2>
        {activity.length === 0 ? (
          <EmptyState title="Nothing has happened yet." />
        ) : (
          <ul className="activity">
            {activity.map((item) => (
              <li key={item.id}>
                {item.href ? <Link href={item.href}>{item.text}</Link> : <span>{item.text}</span>}
                <span className="muted">
                  <DateTime value={item.at} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
