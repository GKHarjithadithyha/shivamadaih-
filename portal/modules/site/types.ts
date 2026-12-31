import type { BilingualText } from "@/types/domain";
import type { Row } from "@/types/database";

import type { SiteEvent } from "./events";

export interface SitePhoto {
  url: string;
  /** Ready-made small copy of a bundled photograph, served as it is. */
  thumb?: string;
  width: number;
  height: number;
  alt: BilingualText;
  /** Where the photograph was taken, when the office recorded it. */
  location: BilingualText;
}

export interface SitePost {
  id: string;
  /** Number of the page that lists this post. */
  page: number;
  title: BilingualText;
  description: BilingualText;
  tags: { id: string; name: BilingualText }[];
  photos: SitePhoto[];
  /** The rest of its collection: counted and opened with the album, but not laid out on the page. */
  morePhotos?: SitePhoto[];
  /** Address of the cover the office chose; the first photograph without one. */
  coverUrl?: string | null;
  /** Day of the event or of the completion of a work, and its place, when recorded. */
  eventDate?: string | null;
  location?: BilingualText;
  isStory: boolean;
}

export interface NamedOption {
  id: string;
  name: BilingualText;
}

export interface SitePublication {
  id: string;
  title: BilingualText;
  summary: BilingualText;
  author: BilingualText;
  language: string;
  publishedOn: string | null;
  cover: SitePhoto | null;
  coverUrl: string | null;
  pdfUrl: string | null;
  downloadUrl: string | null;
}

/** What the header, menu and footer show on every page. */
export interface SiteFrame {
  name: BilingualText;
  logo: SitePhoto | null;
  footerLogo: SitePhoto | null;
  address: BilingualText;
  timings: BilingualText;
  phone: string;
  email: string;
  social: { network: string; url: string }[];
  /** What the map is centred on: exact coordinates when set, otherwise the address. */
  mapQuery: BilingualText;
  /** Download address of the Kannada book, offered in the phone menu. */
  bookUrl: string | null;
}

export interface SiteData extends SiteFrame {
  /** Complaints are accepted without mobile verification. */
  guestComplaints: boolean;
  news: {
    id: string;
    title: BilingualText;
    description: BilingualText;
    category: string;
    newsDate: string;
    sourceName: string | null;
    sourceUrl: string | null;
    cover: SitePhoto | null;
    coverUrl: string | null;
  }[];
  albums: {
    id: string;
    title: BilingualText;
    description: BilingualText;
    eventDate: string | null;
    /** Section page that shows this album as a photo strip, or null for the gallery only. */
    page: number | null;
    photos: SitePhoto[];
    coverUrl: string | null;
    /** A bundled album: shown without its own heading, as in the original design. */
    curated?: boolean;
  }[];
  constituency: {
    profile: Omit<Row<"constituency_profile">, "updated_by"> | null;
    stats: Row<"constituency_stats">[];
  } | null;
  publications: SitePublication[];
  hero: {
    heading: BilingualText;
    description: BilingualText;
    primaryLabel: BilingualText;
    secondaryLabel: BilingualText;
    photo: SitePhoto | null;
  } | null;
  about: {
    biography: BilingualText;
    journey: BilingualText;
    vision: BilingualText;
    portrait: SitePhoto | null;
    son: SitePhoto | null;
  } | null;
  posts: SitePost[];
  /** Home page only: the latest featured events of Functions & Inaugurations, newest first. */
  featuredEvents: SiteEvent[];
  /** Home page only: the latest featured completed works, newest first. */
  featuredWorks: SiteEvent[];
  /** Home page only: the latest featured public meetings, newest first. */
  featuredMeetings: SiteEvent[];
  /** Home page only: the latest featured upcoming projects, newest first. */
  featuredProjects: SiteEvent[];
  /** Pages of those four sections only: the first batch of the section's entries, newest first. */
  events: SiteEvent[];
  /** Whether more events than `events` are published. */
  moreEvents: boolean;
  publication: (SitePublication & { pdfUrl: string }) | null;
  categories: (NamedOption & { slug: string })[];
  departments: NamedOption[];
}

/** Text in the visitor's language, or in the other one when it was not translated. */
export function pick(text: BilingualText, kn: boolean): string {
  return kn ? text.kn || text.en : text.en || text.kn;
}
