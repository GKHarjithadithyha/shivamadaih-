import { describe, expect, it } from "vitest";

import {
  coverPost,
  eventHref,
  EVENT_BATCH,
  featuredEvents,
  formatEventDate,
  HOME_EVENTS,
  mapEvent,
  mapEventPage,
  slideItems,
  summarize,
  type EventRow,
  type SiteEvent,
} from "@/modules/site/events";
import { locate, PAGE, pageHref, resolveSlug } from "@/modules/site/pages";
import { STATIC_ALBUMS } from "@/modules/site/static-content";
import { pick, type SitePhoto } from "@/modules/site/types";

const photoOf = (name: string): SitePhoto => ({
  url: `https://example.test/${name}.webp`,
  width: 1200,
  height: 800,
  alt: { en: name, kn: "" },
  location: { en: "", kn: "" },
});
// A stored photograph is its name; `null` stands for a photograph whose file is gone.
const toPhoto = (media: string | null) => (media ? photoOf(media) : null);

let counter = 0;
function row(change: Partial<EventRow<string>> = {}): EventRow<string> {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    slug: `event-${counter}`,
    category: "function_inauguration",
    project_status: null,
    publication_status: "published",
    deleted_at: null,
    title_en: `Event ${counter}`,
    title_kn: `ಕಾರ್ಯಕ್ರಮ ${counter}`,
    description_en: "A road was opened.",
    description_kn: "ರಸ್ತೆ ಉದ್ಘಾಟನೆ.",
    location_en: "Hosadurga",
    location_kn: "ಹೊಸದುರ್ಗ",
    event_date: "2026-12-20",
    start_date: null,
    completion_date: null,
    published_at: "2026-12-21T08:00:00Z",
    is_featured: true,
    cover_image_id: null,
    post_media: [{ media_id: `m${counter}`, display_order: 0, media: `photo-${counter}` }],
    post_tags: [],
    ...change,
  };
}

/** A completed work: the same table, told apart by its category and project status. */
const workRow = (change: Partial<EventRow<string>> = {}) =>
  row({
    category: "development_work",
    project_status: "completed",
    event_date: null,
    completion_date: "2026-11-30",
    ...change,
  });

const event = (change: Partial<SiteEvent> = {}): SiteEvent => ({
  ...mapEvent(row(), toPhoto)!,
  ...change,
});

describe("which events are shown", () => {
  it("shows a published inauguration event", () => {
    const shown = mapEvent(row({ slug: "bridge-opening" }), toPhoto);
    expect(shown).toMatchObject({ slug: "bridge-opening", featured: true });
    expect(shown?.cover?.url).toBe("https://example.test/photo-" + counter + ".webp");
  });

  it.each([
    ["draft", { publication_status: "draft" }],
    ["archived", { publication_status: "archived" }],
    ["deleted", { deleted_at: "2026-12-22T00:00:00Z" }],
    ["a category of no section", { category: "general" }],
    ["a slug that cannot be an address", { slug: "Bad Slug/../x" }],
  ])("hides %s", (_, change) => {
    expect(mapEvent(row(change), toPhoto)).toBeNull();
    expect(mapEventPage(row(change), toPhoto)).toBeNull();
  });

  it("shows a completed work in its own section, with its completion date", () => {
    expect(mapEvent(workRow(), toPhoto)).toMatchObject({
      page: PAGE.works,
      eventDate: "2026-11-30",
      featured: true,
    });
    expect(mapEvent(row(), toPhoto)).toMatchObject({ page: PAGE.inaugurations });
  });

  it("shows a public meeting in its own section, with the day it was held", () => {
    const meeting = row({ category: "public_meeting", slug: "ward-meeting" });
    expect(mapEvent(meeting, toPhoto)).toMatchObject({
      page: PAGE.meetings,
      eventDate: "2026-12-20",
    });
    expect(mapEvent({ ...meeting, publication_status: "draft" }, toPhoto)).toBeNull();
    expect(mapEvent({ ...meeting, publication_status: "archived" }, toPhoto)).toBeNull();
    expect(mapEvent({ ...meeting, deleted_at: "2026-12-22T00:00:00Z" }, toPhoto)).toBeNull();
  });

  it.each([
    ["a project without a status", { project_status: null }] as const,
    ["a project with an unknown status", { project_status: "toString" }] as const,
    ["a draft", { publication_status: "draft" }] as const,
    ["an archived work", { publication_status: "archived" }] as const,
    ["a deleted work", { deleted_at: "2026-12-22T00:00:00Z" }] as const,
  ])("hides %s from Completed Works", (_, change) => {
    expect(mapEvent(workRow(change), toPhoto)).toBeNull();
    expect(mapEventPage(workRow(change), toPhoto)).toBeNull();
  });

  it.each([
    ["proposed", "Proposed"],
    ["approved", "Approved"],
    ["upcoming", "Upcoming"],
    ["in_progress", "In progress"],
  ])("shows a %s project in Upcoming Projects only, until the same row is completed", (status, name) => {
    const project = workRow({
      project_status: status,
      start_date: "2027-01-05",
      completion_date: "2027-06-30",
      post_tags: [{ tags: { name_en: "Roads", name_kn: null } }],
    });
    const before = mapEventPage(project, toPhoto)!;
    // The planned completion date is not public: only the start is shown.
    expect(before).toMatchObject({
      page: PAGE.upcoming,
      status: { en: name },
      eventDate: "2027-01-05",
      tags: [{ en: "Roads", kn: "" }],
    });
    expect(before.status?.kn).toBeTruthy();
    expect(JSON.stringify(before)).not.toContain("2027-06-30");

    const after = mapEventPage({ ...project, project_status: "completed" }, toPhoto)!;
    expect(after).toMatchObject({ id: before.id, slug: before.slug, page: PAGE.works, status: null });
    expect(after.photos).toEqual(before.photos);
    // Completed as a draft: in neither section.
    const draft = { ...project, project_status: "completed", publication_status: "draft" };
    expect(mapEvent(draft, toPhoto)).toBeNull();
  });

  it("keeps an event without a photograph for the section page, with nothing to show", () => {
    const shown = mapEvent(row({ post_media: [] }), toPhoto);
    expect(shown).toMatchObject({ cover: null });
    expect(mapEventPage(row({ post_media: [] }), toPhoto)?.photos).toEqual([]);
  });
});

describe("the photograph of an event", () => {
  const media = (id: string, display_order: number, name: string | null) => ({
    media_id: id,
    display_order,
    media: name,
  });

  it("uses the cover the office chose", () => {
    const shown = mapEventPage(
      row({
        cover_image_id: "b",
        post_media: [media("a", 0, "first"), media("b", 1, "chosen"), media("c", 2, "last")],
      }),
      toPhoto,
    )!;
    expect(shown.cover?.alt.en).toBe("chosen");
    // The cover leads, the rest keep the order the office set, and nothing repeats.
    expect(shown.photos.map((photo) => photo.alt.en)).toEqual(["chosen", "first", "last"]);
  });

  it("falls back to the first photograph by display order", () => {
    const shown = mapEvent(
      row({ post_media: [media("b", 5, "second"), media("a", 1, "first")] }),
      toPhoto,
    )!;
    expect(shown.cover?.alt.en).toBe("first");
  });

  it("skips a photograph that has no file, also when it is the chosen cover", () => {
    const shown = mapEventPage(
      row({
        cover_image_id: "a",
        post_media: [media("a", 0, null), media("b", 1, "usable"), media("c", 2, null)],
      }),
      toPhoto,
    )!;
    expect(shown.cover?.alt.en).toBe("usable");
    expect(shown.photos).toHaveLength(1);
  });

  it("lists a photograph used twice once", () => {
    const shown = mapEventPage(
      row({ post_media: [media("a", 0, "same"), media("b", 1, "same"), media("c", 2, "other")] }),
      toPhoto,
    )!;
    expect(shown.photos.map((photo) => photo.alt.en)).toEqual(["same", "other"]);
  });
});

describe("text of an event", () => {
  it("falls back to English for what is not translated", () => {
    const shown = mapEvent(
      row({ title_kn: "", description_kn: null, location_kn: "  " }),
      toPhoto,
    )!;
    expect(pick(shown.title, true)).toBe(shown.title.en);
    expect(pick(shown.summary, true)).toBe("A road was opened.");
    expect(pick(shown.location, true)).toBe("Hosadurga");
  });

  it("falls back the other way when only Kannada exists", () => {
    const shown = mapEvent(row({ title_en: "", title_kn: "ಉದ್ಘಾಟನೆ" }), toPhoto)!;
    expect(pick(shown.title, false)).toBe("ಉದ್ಘಾಟನೆ");
  });

  it("copes with the optional facts being absent", () => {
    const shown = mapEvent(
      row({ location_en: null, location_kn: null, event_date: null, description_en: null }),
      toPhoto,
    )!;
    expect(shown.location).toEqual({ en: "", kn: "" });
    expect(shown.eventDate).toBeNull();
    expect(shown.summary.en).toBe("");
  });

  it("summarizes a description for a slide", () => {
    expect(summarize("**Bold** start\n\n- item one\n- item two")).toBe("Bold start item one item two");
    const long = `${"word ".repeat(80)}end`;
    const short = summarize(long, 50);
    expect(short.length).toBeLessThanOrEqual(51);
    expect(short.endsWith("…")).toBe(true);
    expect(short).not.toMatch(/wor…$/);
  });

  it("writes dates in a fixed format in both languages", () => {
    expect(formatEventDate("2026-12-27", false)).toBe("27 Dec 2026");
    expect(formatEventDate("2026-01-05", true)).toBe("5 ಜನವರಿ 2026");
    expect(formatEventDate("2026-12-27T10:00:00Z", false)).toBe("27 Dec 2026");
    expect(formatEventDate(null, false)).toBe("");
    expect(formatEventDate("soon", true)).toBe("");
    expect(formatEventDate("2026-13-01", false)).toBe("");
  });
});

describe("featured events of the home page", () => {
  const at = (day: number) => `2026-12-${String(day).padStart(2, "0")}T08:00:00Z`;
  const featured = (change: Partial<SiteEvent> = {}) => event({ featured: true, ...change });

  it("lists featured events newest first and leaves the others out", () => {
    const old = featured({ publishedAt: at(1) });
    const latest = featured({ publishedAt: at(9) });
    const plain = event({ featured: false, publishedAt: at(20) });
    expect(featuredEvents([old, plain, latest]).map((e) => e.id)).toEqual([latest.id, old.id]);
  });

  it("keeps one fixed order when two events were published together", () => {
    const [a, b, c] = [featured({ id: "b" }), featured({ id: "a" }), featured({ id: "c" })].map(
      (e) => ({ ...e, publishedAt: at(5) }),
    );
    expect(featuredEvents([a!, b!, c!]).map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(featuredEvents([c!, b!, a!]).map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("puts an event with no publication time last", () => {
    const none = featured({ publishedAt: null });
    const some = featured({ publishedAt: at(2) });
    expect(featuredEvents([none, some]).map((e) => e.id)).toEqual([some.id, none.id]);
  });

  it("takes the ten newest when more are featured", () => {
    const many = Array.from({ length: 14 }, (_, i) => featured({ publishedAt: at(i + 1) }));
    const shown = featuredEvents(many);
    expect(shown).toHaveLength(HOME_EVENTS);
    expect(shown[0]?.publishedAt).toBe(at(14));
    expect(shown.at(-1)?.publishedAt).toBe(at(5));
  });

  it("shows fewer than ten as they are", () => {
    expect(featuredEvents([featured()])).toHaveLength(1);
    expect(featuredEvents([])).toEqual([]);
  });

  it("lists a repeated event once and skips one without a photograph", () => {
    const one = featured();
    const bare = featured({ cover: null });
    expect(featuredEvents([one, { ...one }, bare])).toEqual([one]);
  });
});

describe.each([
  ["Functions & Inaugurations", PAGE.inaugurations],
  ["Completed Works", PAGE.works],
  ["Public Meetings", PAGE.meetings],
  ["Upcoming Projects", PAGE.upcoming],
])("slides of the home page: %s", (_, page) => {
  const albums = STATIC_ALBUMS.filter((album) => album.page === page).map(
    (album) => ({
      id: album.id,
      page,
      title: album.title,
      description: album.description,
      tags: [],
      photos: album.photos,
      isStory: false,
    }),
  );
  const staticPhotos = albums.flatMap((album) => album.photos);

  it("is the static slideshow as it was when no event is featured", () => {
    const slides = slideItems([event({ featured: false })], albums);
    expect(slides.every((slide) => slide.kind === "photo")).toBe(true);
    expect(slides.map((slide) => slide.photo)).toEqual(staticPhotos);
    expect(slides).toHaveLength(staticPhotos.length);
  });

  it("puts the events first and every static photograph after them, in order", () => {
    const newer = event({ publishedAt: "2026-12-26T00:00:00Z" });
    const older = event({ publishedAt: "2026-12-20T00:00:00Z" });
    const slides = slideItems([older, newer], albums);
    expect(slides.slice(0, 2).map((slide) => slide.kind)).toEqual(["event", "event"]);
    expect(slides.slice(0, 2).map((slide) => (slide.kind === "event" ? slide.event.id : ""))).toEqual(
      [newer.id, older.id],
    );
    expect(slides.slice(2).map((slide) => slide.photo)).toEqual(staticPhotos);
    expect(slides.slice(0, 2).map((slide) => slide.photo)).toEqual([newer.cover, older.cover]);
  });

  it("never takes more than ten events, and the static photographs stay whole", () => {
    const many = Array.from({ length: 13 }, (_, i) =>
      event({ publishedAt: `2026-12-${String(i + 1).padStart(2, "0")}T00:00:00Z` }),
    );
    const slides = slideItems(many, albums);
    expect(slides.filter((slide) => slide.kind === "event")).toHaveLength(HOME_EVENTS);
    expect(slides.filter((slide) => slide.kind === "photo")).toHaveLength(staticPhotos.length);
  });

  it("gives every slide its own key", () => {
    const slides = slideItems([event(), event()], albums);
    expect(new Set(slides.map((slide) => slide.key)).size).toBe(slides.length);
  });

  it("shows an event's photograph on its own in the full-screen viewer", () => {
    const shown = event();
    const post = coverPost(shown);
    expect(post.photos).toEqual([shown.cover]);
    expect(post.title).toEqual(shown.title);
  });
});

describe("addresses of events", () => {
  it("builds the page of an event in both languages", () => {
    const opening = { page: PAGE.inaugurations, slug: "bridge-opening" };
    expect(eventHref(opening, false)).toBe("/inaugurations/bridge-opening");
    expect(eventHref(opening, true)).toBe("/kn/inaugurations/bridge-opening");
    const work = { page: PAGE.works, slug: "new-road" };
    expect(eventHref(work, false)).toBe("/works/new-road");
    expect(eventHref(work, true)).toBe("/kn/works/new-road");
    expect(eventHref({ page: PAGE.meetings, slug: "ward" }, true)).toBe("/kn/meetings/ward");
    expect(eventHref({ page: PAGE.upcoming, slug: "road" }, true)).toBe("/kn/upcoming/road");
    expect(pageHref(PAGE.inaugurations, false)).toBe("/inaugurations");
  });

  it("reads them back, with their language", () => {
    expect(resolveSlug(["inaugurations", "bridge-opening"])).toEqual({
      page: PAGE.inaugurations,
      kn: false,
      event: "bridge-opening",
    });
    expect(resolveSlug(["kn", "inaugurations", "bridge-opening"])).toEqual({
      page: PAGE.inaugurations,
      kn: true,
      event: "bridge-opening",
    });
    expect(resolveSlug(["kn", "works", "new-road"])).toEqual({
      page: PAGE.works,
      kn: true,
      event: "new-road",
    });
    expect(locate("/kn/inaugurations/bridge-opening")).toEqual({
      page: PAGE.inaugurations,
      kn: true,
      event: "bridge-opening",
    });
  });

  it("knows no other nested address", () => {
    expect(resolveSlug(["news", "new-road"])).toBeNull();
    expect(resolveSlug(["gallery", "bridge-opening"])).toBeNull();
    expect(resolveSlug(["inaugurations", "Bridge"])).toBeNull();
    expect(resolveSlug(["inaugurations", "a", "b"])).toBeNull();
    expect(resolveSlug(["inaugurations", "-x"])).toBeNull();
    expect(resolveSlug(["inaugurations"])).toEqual({ page: PAGE.inaugurations, kn: false });
  });

  it("loads further events in whole batches only", () => {
    expect(EVENT_BATCH).toBe(12);
  });
});
