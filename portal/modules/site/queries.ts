import "server-only";

import { cache } from "react";

import { publicFileUrl } from "@/lib/storage/public-url";
import { toAppError, unwrap } from "@/lib/supabase/db-error";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import type { BilingualText } from "@/types/domain";

import { guestComplaints } from "@/modules/complaints/guest-mode";

import {
  EVENT_BATCH,
  EVENT_CATEGORY,
  featuredEvents as latestFeatured,
  HOME_EVENTS,
  mapEvent,
  mapEventPage,
  MEETING_CATEGORY,
  PROJECT_STATUSES,
  type SiteEvent,
  type SiteEventPage,
  WORK_CATEGORY,
} from "./events";
import { mergeSiteContent } from "./merge";
import { COLLECTION_PAGES, type EventSection, isEventSection, PAGE } from "./pages";
import type { SiteData, SiteFrame, SitePhoto, SitePost } from "./types";

const MEDIA =
  "bucket_name, storage_path, width, height, alt_text_en, alt_text_kn, location_en, location_kn";

interface MediaRow {
  bucket_name: string;
  storage_path: string;
  width: number | null;
  height: number | null;
  alt_text_en: string | null;
  alt_text_kn: string | null;
  location_en: string | null;
  location_kn: string | null;
}

const text = (en: string | null | undefined, kn: string | null | undefined): BilingualText => ({
  en: en?.trim() ?? "",
  kn: kn?.trim() ?? "",
});

const photo = (row: MediaRow | null | undefined): SitePhoto | null =>
  row
    ? {
        url: publicFileUrl(row),
        width: row.width ?? 1200,
        height: row.height ?? 800,
        alt: text(row.alt_text_en, row.alt_text_kn),
        location: text(row.location_en, row.location_kn),
      }
    : null;

function postPage(category: string, projectStatus: string | null): number {
  if (category === "function_inauguration") return PAGE.inaugurations;
  if (category === "public_meeting") return PAGE.meetings;
  return projectStatus === "completed" ? PAGE.works : PAGE.upcoming;
}

/** Read once per page build: the layout, the page and its title all need it. */
export const getSettings = cache(async () => {
  const { data, error } = await createSupabasePublicClient()
    .from("site_settings")
    .select(
      `*, logo:media!site_settings_logo_media_id_fkey(${MEDIA}),
       footer_logo:media!site_settings_footer_logo_media_id_fkey(${MEDIA})`,
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data;
});

export function siteName(settings: Awaited<ReturnType<typeof getSettings>>): BilingualText {
  return text(
    settings?.website_name_en || "R. Shivamadaiah",
    settings?.website_name_kn || "ಆರ್. ಶಿವಮಾದಯ್ಯ",
  );
}

async function getHero(): Promise<SiteData["hero"]> {
  const { data, error } = await createSupabasePublicClient()
    .from("hero_sections")
    .select(`*, media(${MEDIA})`)
    .order("display_order")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw toAppError(error);
  return (
    data && {
      heading: text(data.heading_en, data.heading_kn),
      description: text(data.description_en, data.description_kn),
      primaryLabel: text(data.primary_cta_label_en, data.primary_cta_label_kn),
      secondaryLabel: text(data.secondary_cta_label_en, data.secondary_cta_label_kn),
      photo: photo(data.media),
    }
  );
}

async function getAbout(): Promise<SiteData["about"]> {
  const { data, error } = await createSupabasePublicClient()
    .from("about_sections")
    .select(
      `*, portrait:media!about_sections_personal_media_id_fkey(${MEDIA}),
       son:media!about_sections_son_media_id_fkey(${MEDIA})`,
    )
    .order("display_order")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw toAppError(error);
  return (
    data && {
      biography: text(data.biography_en, data.biography_kn),
      journey: text(data.service_journey_en, data.service_journey_kn),
      vision: text(data.vision_en, data.vision_kn),
      portrait: photo(data.portrait),
      son: photo(data.son),
    }
  );
}

/**
 * Row Level Security returns published posts only. Featured posts come first. The four sections
 * have their own, bounded reads below, so only the Gallery and Complaints pages still list their
 * posts here. The home page lists the resolved complaints told as stories, which are stored as
 * completed works.
 */
async function getPosts(storiesOnly: boolean): Promise<SitePost[]> {
  const supabase = createSupabasePublicClient();
  const all = supabase
    .from("posts")
    .select(
      `id, category, project_status, title_en, title_kn, description_en, description_kn,
         location_en, location_kn, event_date, completion_date, cover_image_id,
         post_media!post_media_post_id_fkey(media_id, display_order, media(${MEDIA})),
         post_tags(tags(id, name_en, name_kn))`,
    );
  const [posts, stories] = await Promise.all([
    // shortcut: every published post in one read (PostgREST stops at 1000), page it before that.
    (storiesOnly
      ? all.eq("category", WORK_CATEGORY).eq("project_status", "completed")
      : all
    )
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false })
      .order("id"),
    supabase.rpc("get_public_story_ids"),
  ]);
  // Stories are only an extra label, so a database without that function still shows the posts.
  if (stories.error) console.error("[Site] stories", stories.error.message);
  const storyIds = new Set(stories.data ?? []);
  const mapped = unwrap(posts).map((post) => ({
    id: post.id,
    page: postPage(post.category, post.project_status),
    title: text(post.title_en, post.title_kn),
    description: text(post.description_en, post.description_kn),
    tags: post.post_tags.flatMap(({ tags }) =>
      tags ? [{ id: tags.id, name: text(tags.name_en, tags.name_kn) }] : [],
    ),
    photos: post.post_media
      .toSorted(
        (a, b) =>
          Number(b.media_id === post.cover_image_id) - Number(a.media_id === post.cover_image_id) ||
          a.display_order - b.display_order,
      )
      .flatMap(({ media }) => photo(media) ?? []),
    eventDate: post.category === WORK_CATEGORY ? post.completion_date : post.event_date,
    location: text(post.location_en, post.location_kn),
    isStory: storyIds.has(post.id),
  }));
  return storiesOnly ? mapped.filter((post) => post.isStory) : mapped;
}

const EVENT_COLUMNS = `id, slug, category, project_status, publication_status, deleted_at,
  title_en, title_kn, description_en, description_kn, location_en, location_kn, event_date,
  start_date, completion_date, published_at, is_featured, cover_image_id,
  post_media!post_media_post_id_fkey(media_id, display_order, media(${MEDIA})),
  post_tags(tags(name_en, name_kn))`;

/** Entries of one section: every event or meeting, or the projects that are, or are not, completed. */
function events(section: EventSection) {
  const posts = createSupabasePublicClient().from("posts").select(EVENT_COLUMNS);
  if (section === PAGE.inaugurations) return posts.eq("category", EVENT_CATEGORY);
  if (section === PAGE.meetings) return posts.eq("category", MEETING_CATEGORY);
  const projects = posts.eq("category", WORK_CATEGORY);
  return section === PAGE.works
    ? projects.eq("project_status", "completed")
    : projects.in("project_status", Object.keys(PROJECT_STATUSES));
}
/** Entries of the section asked for, and never one of another, whatever the database returned. */
const inSection = <T extends SiteEvent>(event: T | null, section: EventSection): T | null =>
  event?.page === section ? event : null;
/** Newest publication first; `id` then keeps one fixed order when two share a time. */
const newest = { ascending: false, nullsFirst: false };

/** Home page: the latest featured entries. Only these few rows are read, whatever else exists. */
export async function getFeaturedEvents(section: EventSection): Promise<SiteEvent[]> {
  const rows = unwrap(
    await events(section)
      .eq("is_featured", true)
      .order("published_at", newest)
      .order("id")
      // Twice the places shown: an event without a photograph takes none of them.
      .limit(HOME_EVENTS * 2),
  );
  return latestFeatured(rows.flatMap((row) => inSection(mapEvent(row, photo), section) ?? []));
}

/**
 * One batch of events for the section page, and whether another follows. The extra row asked for
 * says so without counting every event.
 */
export async function getEventsPage(
  section: EventSection,
  offset: number,
): Promise<{ items: SiteEvent[]; more: boolean }> {
  const rows = unwrap(
    await events(section)
      .order("published_at", newest)
      .order("id")
      .range(offset, offset + EVENT_BATCH),
  );
  return {
    items: rows
      .slice(0, EVENT_BATCH)
      .flatMap((row) => inSection(mapEvent(row, photo), section) ?? []),
    more: rows.length > EVENT_BATCH,
  };
}

/** One event with its photographs. Null when it does not exist or is not published. */
export const getEventPage = cache(
  async (section: EventSection, slug: string): Promise<SiteEventPage | null> => {
    const { data, error } = await events(section).eq("slug", slug).maybeSingle();
    if (error) throw toAppError(error);
    return data && inSection(mapEventPage(data, photo), section);
  },
);

/** Read once per page build: the menu offers the book on every page. */
const getPublications = cache(async (): Promise<SiteData["publications"]> => {
  const db = createSupabasePublicClient();
  const items: SiteData["publications"] = [];
  for (let offset = 0; ; offset += 500) {
    const rows = unwrap(
      await db
        .from("publications")
        .select(
          `id,title_en,title_kn,description_en,description_kn,author_en,author_kn,language,published_on,pdf_storage_path,allow_download,media(${MEDIA})`,
        )
        .order("display_order")
        .order("published_at", { ascending: false })
        .order("id")
        .range(offset, offset + 499),
    );
    for (const row of rows) {
      const cover = photo(row.media);
      const pdfUrl = row.pdf_storage_path
        ? publicFileUrl({ bucket_name: "publications", storage_path: row.pdf_storage_path })
        : null;
      items.push({
        id: row.id,
        title: text(row.title_en, row.title_kn),
        summary: text(row.description_en, row.description_kn),
        author: text(row.author_en, row.author_kn),
        language: row.language,
        publishedOn: row.published_on,
        cover,
        coverUrl: cover?.url ?? null,
        pdfUrl,
        downloadUrl:
          pdfUrl && row.allow_download ? "/api/v1/publications/" + row.id + "/download" : null,
      });
    }
    if (rows.length < 500) return items;
  }
});
async function getNews(): Promise<SiteData["news"]> {
  const rows = unwrap(
    await createSupabasePublicClient()
      .from("news")
      .select(
        `id,title_en,title_kn,description_en,description_kn,category,news_date,source_name,source_url,media(${MEDIA})`,
      )
      .order("news_date", { ascending: false })
      .order("id"),
  );
  return rows.map((row) => {
    const cover = photo(row.media);
    return {
      id: row.id,
      title: text(row.title_en, row.title_kn),
      description: text(row.description_en, row.description_kn),
      category: row.category,
      newsDate: row.news_date,
      sourceName: row.source_name,
      sourceUrl: row.source_url,
      cover,
      coverUrl: cover?.url ?? null,
    };
  });
}
async function getAlbums(): Promise<SiteData["albums"]> {
  const rows = unwrap(
    await createSupabasePublicClient()
      .from("albums")
      .select(
        `id,title_en,title_kn,description_en,description_kn,event_date,category,cover_image_id,album_media!album_media_album_id_fkey(media_id,display_order,media(${MEDIA}))`,
      )
      .order("display_order")
      .order("id"),
  );
  return rows.map((row) => {
    const links = row.album_media.toSorted((a, b) => a.display_order - b.display_order);
    const photos = links.flatMap((link) => photo(link.media) ?? []);
    return {
      id: row.id,
      title: text(row.title_en, row.title_kn),
      description: text(row.description_en, row.description_kn),
      eventDate: row.event_date,
      page: row.category ? postPage(row.category, "completed") : null,
      photos,
      coverUrl:
        photo(links.find((l) => l.media_id === row.cover_image_id)?.media)?.url ??
        photos[0]?.url ??
        null,
    };
  });
}
async function getConstituency(): Promise<SiteData["constituency"]> {
  const db = createSupabasePublicClient();
  const [profile, stats] = await Promise.all([
    db
      .from("constituency_profile")
      .select(
        "id,name_en,name_kn,overview_en,overview_kn,villages_wards_en,villages_wards_kn,institutions_en,institutions_kn,infrastructure_en,infrastructure_kn,is_public,updated_at",
      )
      .maybeSingle(),
    db.from("constituency_stats").select("*").order("display_order").order("id"),
  ]);
  if (profile.error) throw toAppError(profile.error);
  const rows = unwrap(stats);
  return profile.data || rows.length ? { profile: profile.data, stats: rows } : null;
}

async function getComplaintOptions(): Promise<Pick<SiteData, "categories" | "departments">> {
  const supabase = createSupabasePublicClient();
  const [categories, departments] = await Promise.all([
    supabase.from("complaint_categories").select("id, slug, name_en, name_kn").order("name_en"),
    supabase.rpc("get_public_departments"),
  ]);
  // Choosing a department is optional, so the form still works without the list.
  if (departments.error) console.error("[Site] departments", departments.error.message);
  return {
    categories: unwrap(categories)
      .toSorted((a, b) => Number(a.slug === "other") - Number(b.slug === "other"))
      .map((row) => ({ id: row.id, slug: row.slug, name: text(row.name_en, row.name_kn) })),
    departments: (departments.data ?? []).map((row) => ({
      id: row.id,
      name: text(row.name_en, row.name_kn),
    })),
  };
}

/** What the header, menu and footer show on every page. */
export async function getSiteFrame(): Promise<SiteFrame> {
  const [settings, publications] = await Promise.all([getSettings(), getPublications()]);
  const address = text(settings?.office_address_en, settings?.office_address_kn);
  const { map_latitude: latitude, map_longitude: longitude } = settings ?? {};
  const point = latitude != null && longitude != null ? `${latitude},${longitude}` : "";
  return {
    name: siteName(settings),
    logo: photo(settings?.logo),
    footerLogo: photo(settings?.footer_logo) ?? photo(settings?.logo),
    address,
    timings: text(settings?.office_timings_en, settings?.office_timings_kn),
    phone: settings?.contact_phone ?? "",
    email: settings?.contact_email ?? "",
    social: Object.entries((settings?.social_links ?? {}) as Record<string, unknown>).flatMap(
      ([network, url]) =>
        typeof url === "string" && url.startsWith("https://") ? [{ network, url }] : [],
    ),
    mapQuery: point ? { en: point, kn: point } : address,
    bookUrl: publications.find((p) => p.language === "kn" && p.downloadUrl)?.downloadUrl ?? null,
  };
}

/** Loads only what the requested page shows. */
export async function getSiteData(page: number): Promise<SiteData> {
  const on = (...pages: number[]) => pages.includes(page);
  const showsPosts = on(PAGE.home, PAGE.gallery, PAGE.complaints);
  const [
    frame,
    hero,
    about,
    posts,
    publications,
    news,
    albums,
    constituency,
    options,
    featuredEvents,
    featuredWorks,
    featuredMeetings,
    featuredProjects,
    section,
  ] = await Promise.all([
    getSiteFrame(),
    on(PAGE.home) ? getHero() : null,
    on(PAGE.about) ? getAbout() : null,
    showsPosts ? getPosts(on(PAGE.home)) : [],
    on(PAGE.home, PAGE.publication) ? getPublications() : [],
    on(PAGE.news, PAGE.home) ? getNews() : [],
    on(PAGE.gallery, PAGE.home, ...COLLECTION_PAGES) ? getAlbums() : [],
    on(PAGE.constituency) ? getConstituency() : null,
    on(PAGE.complaints, PAGE.contact) ? getComplaintOptions() : { categories: [], departments: [] },
    on(PAGE.home) ? getFeaturedEvents(PAGE.inaugurations) : [],
    on(PAGE.home) ? getFeaturedEvents(PAGE.works) : [],
    on(PAGE.home) ? getFeaturedEvents(PAGE.meetings) : [],
    on(PAGE.home) ? getFeaturedEvents(PAGE.upcoming) : [],
    isEventSection(page) ? getEventsPage(page, 0) : { items: [], more: false },
  ]);

  const firstPdf = publications.find((p) => p.pdfUrl);
  return {
    ...frame,
    hero,
    about,
    ...mergeSiteContent(page, albums, posts),
    featuredEvents,
    featuredWorks,
    featuredMeetings,
    featuredProjects,
    events: section.items,
    moreEvents: section.more,
    news,
    constituency,
    publications,
    publication: firstPdf?.pdfUrl ? { ...firstPdf, pdfUrl: firstPdf.pdfUrl } : null,
    ...options,
    guestComplaints: guestComplaints(),
  };
}
