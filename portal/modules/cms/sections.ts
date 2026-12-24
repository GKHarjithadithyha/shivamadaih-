import type { PostCategory, ProjectStatus } from "@/types/domain";

export interface Section {
  title: string;
  singular: string;
  description: string;
  category: PostCategory;
  projectStatuses: readonly ProjectStatus[];
}

/** The four CMS collections, keyed by their address under /admin. */
export const SECTIONS = {
  works: {
    title: "Completed works",
    singular: "completed work",
    description: "Finished development works shown on the website.",
    category: "development_work",
    projectStatuses: ["completed"],
  },
  events: {
    title: "Functions and inaugurations",
    singular: "event",
    description: "Functions, ceremonies and inaugurations.",
    category: "function_inauguration",
    projectStatuses: [],
  },
  "public-meetings": {
    title: "Public meetings",
    singular: "public meeting",
    description: "Meetings held with residents.",
    category: "public_meeting",
    projectStatuses: [],
  },
  "upcoming-projects": {
    title: "Upcoming projects",
    singular: "upcoming project",
    description:
      "Proposed, approved, planned and ongoing works. Mark one as completed to move it to Completed works.",
    category: "development_work",
    projectStatuses: ["proposed", "approved", "upcoming", "in_progress"],
  },
} as const satisfies Record<string, Section>;

export type SectionKey = keyof typeof SECTIONS;

export function isSectionKey(value: string): value is SectionKey {
  return Object.hasOwn(SECTIONS, value);
}

export function sectionForPost(post: {
  category: string;
  project_status: string | null;
}): SectionKey {
  if (post.category === "function_inauguration") return "events";
  if (post.category === "public_meeting") return "public-meetings";
  return post.project_status === "completed" ? "works" : "upcoming-projects";
}
