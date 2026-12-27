import type { PermissionAction } from "@/lib/auth/permissions";
import type { StaffRole } from "@/types/domain";

/** Icon names are resolved inside the client sidebar, because components cannot cross to it. */
export type NavigationIcon =
  | "dashboard"
  | "complaints"
  | "works"
  | "events"
  | "meetings"
  | "upcoming"
  | "archive"
  | "media"
  | "departments"
  | "staff"
  | "settings";

export interface NavigationItem {
  href: string;
  label: string;
  permission: PermissionAction;
  icon: NavigationIcon;
  group: "Overview" | "Cases" | "Content" | "Administration";
}

export const NAVIGATION: readonly NavigationItem[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    permission: "dashboard:view",
    icon: "dashboard",
    group: "Overview",
  },
  {
    href: "/admin/complaints",
    label: "Complaints",
    permission: "complaints:read_assigned",
    icon: "complaints",
    group: "Cases",
  },
  {
    href: "/admin/works",
    label: "Completed works",
    permission: "cms:edit",
    icon: "works",
    group: "Content",
  },
  {
    href: "/admin/events",
    label: "Functions and inaugurations",
    permission: "cms:edit",
    icon: "events",
    group: "Content",
  },
  {
    href: "/admin/public-meetings",
    label: "Public meetings",
    permission: "cms:edit",
    icon: "meetings",
    group: "Content",
  },
  {
    href: "/admin/upcoming-projects",
    label: "Upcoming projects",
    permission: "cms:edit",
    icon: "upcoming",
    group: "Content",
  },
  {
    href: "/admin/archive",
    label: "Project archive",
    permission: "cms:edit",
    icon: "archive",
    group: "Content",
  },
  {
    href: "/admin/media",
    label: "Media library",
    permission: "media:manage",
    icon: "media",
    group: "Content",
  },
  {
    href: "/admin/departments",
    label: "Departments",
    permission: "departments:manage",
    icon: "departments",
    group: "Administration",
  },
  {
    href: "/admin/staff",
    label: "Staff",
    permission: "users:manage",
    icon: "staff",
    group: "Administration",
  },
  {
    href: "/admin/settings",
    label: "Website settings",
    permission: "settings:manage",
    icon: "settings",
    group: "Administration",
  },
];

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: "Super admin",
  content_editor: "Content editor",
  complaint_officer: "Complaint officer",
};
