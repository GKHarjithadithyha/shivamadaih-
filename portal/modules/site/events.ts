/**
 * Entries the office published in the admin panel for the sections that show them as slides, cards
 * and pages of their own: "Completed Works", "Functions & Inaugurations", "Public Meetings" and
 * "Upcoming Projects". All are rows of `posts`, and an "event" below is an entry of any of them.
 *
 * Plain functions on plain data, so what is read from the database, which events the home page
 * shows and in what order can be tested without a database or a browser. Reading is in queries.ts,
 * drawing is in components/site.
 */
import type { BilingualText, ProjectStatus } from "@/types/domain";

import { EVENT_SLUG, type EventSection, PAGE, pageHref } from "./pages";
import type { SitePhoto, SitePost } from "./types";

/** `posts.category` of Functions & Inaugurations. */
export const EVENT_CATEGORY = "function_inauguration";
/**
 * `posts.category` of Completed Works, which it shares with Upcoming Projects: a project moves from
 * one to the other when the office marks the same row completed.
 */
export const WORK_CATEGORY = "development_work";
/** `posts.category` of Public Meetings. */
export const MEETING_CATEGORY = "public_meeting";
/** The statuses of a project in Upcoming Projects, and their public names. */
export const PROJECT_STATUSES: Record<Exclude<ProjectStatus, "completed">, BilingualText> = {
  proposed: { en: "Proposed", kn: "ಪ್ರಸ್ತಾವಿತ" },
  approved: { en: "Approved", kn: "ಅನುಮೋದಿತ" },
  upcoming: { en: "Upcoming", kn: "ಮುಂಬರುವ" },
  in_progress: { en: "In progress", kn: "ಪ್ರಗತಿಯಲ್ಲಿದೆ" },
};
/** Featured events in the home page slideshow. */
export const HOME_EVENTS = 10;
/** Cards on the section page, and in every further batch behind "Load more". */
export const EVENT_BATCH = 12;

/** A published event as a list or a slide shows it. */
export interface SiteEvent {
  id: string;
  /** Number of the section page that lists it. */
  page: EventSection;
  /** Last part of the address of the event's own page. */
  slug: string;
  title: BilingualText;
  /** Plain start of the description, short enough for a slide. */
  summary: BilingualText;
  location: BilingualText;
  /** Name of the status of an upcoming project. Null for everything else. */
  status: BilingualText | null;
  /** Day of the event, of the completion of a work, or of the start of a project, `YYYY-MM-DD`. */
  eventDate: string | null;
  publishedAt: string | null;
  featured: boolean;
  /** The cover the office chose, else its first photograph. Null: nothing to show. */
  cover: SitePhoto | null;
  /** Kinds of work the office filed it under. */
  tags?: BilingualText[];
}

/** One event with everything its own page shows. */
export interface SiteEventPage extends SiteEvent {
  description: BilingualText;
  /** Every photograph in the order the office set, the cover first. */
  photos: SitePhoto[];
  tags: BilingualText[];
}

/** What the database returns for one event; `Media` is the shape of a stored photograph. */
export interface EventRow<Media> {
  id: string;
  slug: string;
  category: string;
  project_status: string | null;
  publication_status: string;
  deleted_at: string | null;
  title_en: string | null;
  title_kn: string | null;
  description_en: string | null;
  description_kn: string | null;
  location_en: string | null;
  location_kn: string | null;
  event_date: string | null;
  start_date: string | null;
  completion_date: string | null;
  published_at: string | null;
  is_featured: boolean;
  cover_image_id: string | null;
  post_media: { media_id: string; display_order: number; media: Media | null }[];
  post_tags: { tags: { name_en: string; name_kn: string | null } | null }[];
}

const both = (en: string | null | undefined, kn: string | null | undefined): BilingualText => ({
  en: en?.trim() ?? "",
  kn: kn?.trim() ?? "",
});

/** Plain, one-line start of a description: no markup, cut at a word. */
export function summarize(text: string, max = 200): string {
  const plain = text
    .replaceAll("**", "")
    .replace(/^[-*] /gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).trimEnd()}…`;
}

const statusOf = (status: string | null): BilingualText | null =>
  Object.entries(PROJECT_STATUSES).find(([key]) => key === status)?.[1] ?? null;

/** The one section that shows a row, or null. Completing a project moves it to the other. */
function sectionOf(row: { category: string; project_status: string | null }): EventSection | null {
  if (row.category === EVENT_CATEGORY) return PAGE.inaugurations;
  if (row.category === MEETING_CATEGORY) return PAGE.meetings;
  if (row.category !== WORK_CATEGORY) return null;
  if (row.project_status === "completed") return PAGE.works;
  return statusOf(row.project_status) && PAGE.upcoming;
}

/** The date column that says when, by section. */
const DATE = {
  [PAGE.works]: "completion_date",
  [PAGE.inaugurations]: "event_date",
  [PAGE.meetings]: "event_date",
  [PAGE.upcoming]: "start_date",
} as const;

function read<Media>(row: EventRow<Media>, toPhoto: (media: Media | null) => SitePhoto | null) {
  // Row Level Security already hides everything that is not published. The rule is repeated here,
  // where it can be seen and tested, so a looser policy can never publish a draft by accident.
  const page = sectionOf(row);
  if (page === null || row.publication_status !== "published") return null;
  if (row.deleted_at || !EVENT_SLUG.test(row.slug)) return null;

  const valid = row.post_media
    .toSorted((a, b) => a.display_order - b.display_order)
    .flatMap((link) => {
      const photo = toPhoto(link.media);
      return photo ? [{ id: link.media_id, photo }] : [];
    });
  const chosen = valid.find((item) => item.id === row.cover_image_id) ?? valid[0];
  const photos = chosen
    ? [
        ...new Map(
          [chosen, ...valid].map(({ photo }) => [photo.url, photo] as [string, SitePhoto]),
        ).values(),
      ]
    : [];
  const description = both(row.description_en, row.description_kn);
  const tags = row.post_tags.flatMap((link) =>
    link.tags ? [both(link.tags.name_en, link.tags.name_kn)] : [],
  );
  const event: SiteEvent = {
    id: row.id,
    page,
    slug: row.slug,
    title: both(row.title_en, row.title_kn),
    summary: { en: summarize(description.en), kn: summarize(description.kn) },
    location: both(row.location_en, row.location_kn),
    status: statusOf(row.project_status),
    eventDate: row[DATE[page]],
    publishedAt: row.published_at,
    featured: row.is_featured,
    cover: photos[0] ?? null,
    tags,
  };
  return { event, description, photos, tags };
}

/** A published event for a list or a slide, or null when it must not be shown. */
export function mapEvent<Media>(
  row: EventRow<Media>,
  toPhoto: (media: Media | null) => SitePhoto | null,
): SiteEvent | null {
  return read(row, toPhoto)?.event ?? null;
}

/** A published event with its description and every photograph, or null. */
export function mapEventPage<Media>(
  row: EventRow<Media>,
  toPhoto: (media: Media | null) => SitePhoto | null,
): SiteEventPage | null {
  const found = read(row, toPhoto);
  if (!found) return null;
  const { event, ...rest } = found;
  return { ...event, ...rest };
}

const time = ({ publishedAt }: Pick<SiteEvent, "publishedAt">) =>
  Date.parse(publishedAt ?? "") || 0;

/** Newest publication first; the same publication time keeps one fixed order. */
export const newestFirst = (a: SiteEvent, b: SiteEvent) =>
  time(b) - time(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The latest featured events for the home page slideshow, each listed once. An event without a
 * photograph has nothing to show there, so it neither appears nor takes a place.
 */
export function featuredEvents(events: readonly SiteEvent[], limit = HOME_EVENTS): SiteEvent[] {
  return [...new Map(events.map((event) => [event.id, event])).values()]
    .filter((event) => event.featured && event.cover)
    .toSorted(newestFirst)
    .slice(0, limit);
}

/** One slide of the home page slideshow. */
export type SlideItem =
  | { kind: "event"; key: string; photo: SitePhoto; event: SiteEvent }
  | { kind: "photo"; key: string; photo: SitePhoto; album: SitePost; index: number };

/** The latest featured events first, then every photograph of the albums, in their order. */
export function slideItems(events: readonly SiteEvent[], albums: readonly SitePost[]): SlideItem[] {
  return [
    ...featuredEvents(events).flatMap((event) =>
      event.cover
        ? [{ kind: "event" as const, key: `event:${event.id}`, photo: event.cover, event }]
        : [],
    ),
    ...albums.flatMap((album) =>
      album.photos.map((photo, index) => ({
        kind: "photo" as const,
        key: `photo:${photo.url}`,
        photo,
        album,
        index,
      })),
    ),
  ];
}

/** The photograph of an event as a post of one photograph, which the full-screen viewer shows. */
export const coverPost = (event: SiteEvent): SitePost => ({
  id: event.id,
  page: event.page,
  title: event.title,
  description: event.summary,
  tags: [],
  photos: event.cover ? [event.cover] : [],
  isStory: false,
});

export const eventHref = (event: Pick<SiteEvent, "page" | "slug">, kn: boolean) =>
  pageHref(event.page, kn, event.slug);

const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  kn: [
    "ಜನವರಿ",
    "ಫೆಬ್ರವರಿ",
    "ಮಾರ್ಚ್",
    "ಏಪ್ರಿಲ್",
    "ಮೇ",
    "ಜೂನ್",
    "ಜುಲೈ",
    "ಆಗಸ್ಟ್",
    "ಸೆಪ್ಟೆಂಬರ್",
    "ಅಕ್ಟೋಬರ್",
    "ನವೆಂಬರ್",
    "ಡಿಸೆಂಬರ್",
  ],
};

/** "27 Dec 2026". Fixed text rather than Intl, so the server and the browser draw the same. */
export function formatEventDate(date: string | null, kn: boolean): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  const month = match && MONTHS[kn ? "kn" : "en"][Number(match[2]) - 1];
  return match && month ? `${Number(match[3])} ${month} ${match[1]}` : "";
}
