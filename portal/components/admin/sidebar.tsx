"use client";

import {
  Archive,
  Building2,
  CalendarClock,
  Images,
  LayoutDashboard,
  Layers,
  Menu,
  MessagesSquare,
  PartyPopper,
  Settings,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { NavigationIcon, NavigationItem } from "./navigation";

const ICONS: Record<NavigationIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  complaints: MessagesSquare,
  works: Layers,
  events: PartyPopper,
  meetings: UsersRound,
  upcoming: CalendarClock,
  archive: Archive,
  media: Images,
  departments: Building2,
  staff: Users,
  settings: Settings,
};

/** Grouped menu beside the workspace on wide screens, a dropdown on phones and tablets. */
export function Sidebar({ items }: { items: Omit<NavigationItem, "permission">[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const groups = [...new Set(items.map((item) => item.group))];

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <aside
      ref={root}
      className="sidebar"
      data-open={open}
      onBlur={(event) => {
        // Tabbing out closes it. A tap on iOS focuses nothing, so an empty target is left alone.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="button button-secondary menu-button"
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
        Office menu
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
                        onClick={() => {
                          setOpen(false);
                          // Does nothing beside the workspace, where the button is not shown.
                          button.current?.focus();
                        }}
                      >
                        <Icon size={17} aria-hidden />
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
