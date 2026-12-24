"use client";

import {
  Archive,
  BookOpen,
  Building2,
  CalendarClock,
  Images,
  LayoutDashboard,
  Layers,
  Map,
  Menu,
  MessagesSquare,
  Newspaper,
  GalleryHorizontal,
  Home,
  PartyPopper,
  Settings,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import type { NavigationIcon, NavigationItem } from "./navigation";

const ICONS: Record<NavigationIcon, typeof Home> = {
  dashboard: LayoutDashboard,
  complaints: MessagesSquare,
  works: Layers,
  events: PartyPopper,
  meetings: UsersRound,
  upcoming: CalendarClock,
  archive: Archive,
  news: Newspaper,
  albums: GalleryHorizontal,
  media: Images,
  publications: BookOpen,
  homepage: Home,
  constituency: Map,
  departments: Building2,
  staff: Users,
  settings: Settings,
};

/** Grouped menu beside the workspace on wide screens, a drawer on phones. */
export function Sidebar({ items }: { items: Omit<NavigationItem, "permission">[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = [...new Set(items.map((item) => item.group))];

  return (
    <aside className="sidebar" data-open={open}>
      <button
        type="button"
        className="button button-secondary menu-button"
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        {open ? "Close menu" : "Office menu"}
      </button>
      <nav id="admin-menu" className="sidebar-menu" aria-label="Administration">
        {groups.map((group) => (
          <div key={group} className="menu-group">
            <p className="menu-heading">{group}</p>
            <ul>
              {items
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpen(false)}
                      >
                        <Icon size={18} aria-hidden />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
