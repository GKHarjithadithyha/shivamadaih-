/** Addresses and names of the public pages. The position in this list is the page number. */
const PAGES = [
  ["", "Home", "ಮುಖಪುಟ"],
  ["about", "About", "ಪರಿಚಯ"],
  ["constituency", "Constituency", "ಕ್ಷೇತ್ರ"],
  ["works", "Completed Works", "ಪೂರ್ಣಗೊಂಡ ಕಾಮಗಾರಿಗಳು"],
  ["inaugurations", "Functions & Inaugurations", "ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಉದ್ಘಾಟನೆಗಳು"],
  ["meetings", "Public Meetings", "ಜನಸಭೆಗಳು"],
  ["gallery", "Gallery", "ಚಿತ್ರಸಂಪುಟ"],
  ["news", "News & Media", "ಸುದ್ದಿ"],
  ["services", "Complaints", "ದೂರುಗಳು"],
  ["contact", "Contact", "ಸಂಪರ್ಕ"],
  ["privacy", "Privacy policy", "ಗೌಪ್ಯತೆ"],
  ["accessibility", "Accessibility", "ಸುಲಭ ಪ್ರವೇಶ"],
  ["admin", "Admin Sign In", "ಕಚೇರಿ ಪ್ರವೇಶ"],
  ["upcoming", "Upcoming Projects", "ಮುಂಬರುವ ಯೋಜನೆಗಳು"],
  ["publication", "Kannada Book", "ಕನ್ನಡ ಪುಸ್ತಕ"],
] as const;

export const PAGE = {
  home: 0,
  about: 1,
  constituency: 2,
  works: 3,
  inaugurations: 4,
  meetings: 5,
  gallery: 6,
  news: 7,
  complaints: 8,
  contact: 9,
  privacy: 10,
  accessibility: 11,
  admin: 12,
  upcoming: 13,
  publication: 14,
} as const;

/**
 * The four portfolio collections, in homepage order. Their published entries are slides and cards,
 * and have a page each (events.ts).
 */
const EVENT_PAGES = [PAGE.works, PAGE.inaugurations, PAGE.meetings, PAGE.upcoming] as const;
export type EventSection = (typeof EVENT_PAGES)[number];
export const isEventSection = (page: number): page is EventSection =>
  (EVENT_PAGES as readonly number[]).includes(page);

/** The same pages, for a page that may be any number. */
export const COLLECTION_PAGES: readonly number[] = EVENT_PAGES;

export const SITE_PATHS: readonly string[] = PAGES.map(([path]) => path);

export function pageName(page: number, kn: boolean): string {
  return PAGES[page]?.[kn ? 2 : 1] ?? "";
}

/** What `posts.slug` allows, and so the last part of the address of an event's own page. */
export const EVENT_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * English pages live at /<path>, Kannada pages at /kn/<path>. Staff pages have one address.
 * An event, a work, a public meeting and a project have their own page below their section:
 * /<path>/<event>.
 */
export function pageHref(page: number, kn: boolean, event?: string): string {
  if (page === PAGE.admin) return "/admin";
  const href = `${kn ? "/kn" : ""}${page ? `/${SITE_PATHS[page]}` : ""}` || "/";
  return event ? `${href}/${event}` : href;
}

export function resolveSlug(
  slug: readonly string[] = [],
): { page: number; kn: boolean; event?: string } | null {
  const kn = slug[0] === "kn";
  const rest = kn ? slug.slice(1) : slug;
  const page = SITE_PATHS.indexOf(rest[0] ?? "");
  // "/kn/" + "" cannot be reached; an unknown address does not exist.
  if (page < 0) return null;
  if (rest.length <= 1) return { page, kn };
  // The only nested addresses are the pages of one entry, such as /inaugurations/<slug>.
  const event = rest[1];
  return isEventSection(page) && rest.length === 2 && event && EVENT_SLUG.test(event)
    ? { page, kn, event }
    : null;
}

/**
 * Page and language of the address in the browser. An address that is not a page counts as Home:
 * one of them is /auto, which next.config.mjs puts behind "/" for a first visit.
 *
 * While Vercel renders a cached page, `usePathname` gives the parts joined with an encoded slash:
 * "/kn%2Fworks" for /kn/works. Only that one character is decoded, so a malformed address in the
 * browser cannot throw here.
 */
export function locate(pathname: string): { page: number; kn: boolean; event?: string } {
  const slug = pathname.split(/\/|%2F/i).filter(Boolean);
  return resolveSlug(slug) ?? { page: PAGE.home, kn: slug[0] === "kn" };
}
