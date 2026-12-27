import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  reads: [] as { table: string; calls: [string, unknown[]][] }[],
  answer: null as unknown,
}));

vi.mock("@/lib/storage/public-url", () => ({
  publicFileUrl: (file: { bucket_name: string; storage_path: string }) =>
    `https://example.test/${file.bucket_name}/${file.storage_path}`,
}));

// Every call on a read is written down; awaiting the read gives the prepared answer.
vi.mock("@/lib/supabase/public", () => ({
  createSupabasePublicClient: () => ({
    from: (table: string) => {
      const read = { table, calls: [] as [string, unknown[]][] };
      db.reads.push(read);
      const builder: unknown = new Proxy(
        {},
        {
          get: (_, method: string) =>
            method === "then"
              ? (resolve: (value: unknown) => void) => resolve({ data: db.answer, error: null })
              : (...args: unknown[]) => {
                  read.calls.push([method, args]);
                  return builder;
                },
        },
      );
      return builder;
    },
  }),
}));

import { EVENT_BATCH, HOME_EVENTS } from "@/modules/site/events";
import { PAGE } from "@/modules/site/pages";
import {
  getEventPage,
  getEventsPage,
  getFeaturedEvents,
} from "@/modules/site/queries";

let counter = 0;
const row = (change: Record<string, unknown> = {}) => {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    slug: `event-${counter}`,
    category: "function_inauguration",
    project_status: null as string | null,
    publication_status: "published",
    deleted_at: null,
    title_en: `Event ${counter}`,
    title_kn: null,
    description_en: "Opened.",
    description_kn: null,
    location_en: null,
    location_kn: null,
    event_date: null,
    start_date: null,
    completion_date: null,
    published_at: "2026-12-21T08:00:00Z",
    is_featured: false,
    cover_image_id: null,
    post_media: [
      {
        media_id: `m${counter}`,
        display_order: 0,
        media: {
          bucket_name: "public-portfolio",
          storage_path: `events/${counter}.webp`,
          width: 1600,
          height: 900,
          alt_text_en: null,
          alt_text_kn: null,
          location_en: null,
          location_kn: null,
        },
      },
    ],
    post_tags: [],
    ...change,
  };
};

const read = () => db.reads.at(-1)!;
const called = (method: string) => read().calls.filter(([name]) => name === method);
const newest = { ascending: false, nullsFirst: false };

beforeEach(() => {
  db.reads.length = 0;
});

describe("events of the section page", () => {
  it("reads one batch, newest first, and asks for one more row to know whether another follows", async () => {
    db.answer = Array.from({ length: EVENT_BATCH + 1 }, () => row());
    const { items, more } = await getEventsPage(PAGE.inaugurations, 0);
    expect(items).toHaveLength(EVENT_BATCH);
    expect(more).toBe(true);
    expect(read().table).toBe("posts");
    expect(called("eq")).toEqual([["eq", ["category", "function_inauguration"]]]);
    expect(called("order")).toEqual([
      ["order", ["published_at", newest]],
      ["order", ["id"]],
    ]);
    expect(called("range")).toEqual([["range", [0, EVENT_BATCH]]]);
    expect(called("limit")).toEqual([]);
  });

  it("continues where the last batch ended and ends with a short batch", async () => {
    db.answer = Array.from({ length: 5 }, () => row());
    const { items, more } = await getEventsPage(PAGE.inaugurations, 2 * EVENT_BATCH);
    expect(items).toHaveLength(5);
    expect(more).toBe(false);
    expect(called("range")).toEqual([["range", [24, 24 + EVENT_BATCH]]]);
  });

  it("never lists what is not published, even if the database returned it", async () => {
    db.answer = [
      row(),
      row({ publication_status: "draft" }),
      row({ publication_status: "archived" }),
      row({ deleted_at: "2026-12-22T00:00:00Z" }),
    ];
    expect((await getEventsPage(PAGE.inaugurations, 0)).items).toHaveLength(1);
  });

  it("lists an event without a photograph, with nothing to show", async () => {
    db.answer = [row({ post_media: [] })];
    const { items } = await getEventsPage(PAGE.inaugurations, 0);
    expect(items).toHaveLength(1);
    expect(items[0]?.cover).toBeNull();
  });
});

describe("events of the home page", () => {
  it("reads only the latest featured ones, a few more than are shown", async () => {
    db.answer = [];
    await getFeaturedEvents(PAGE.inaugurations);
    expect(called("eq")).toEqual([
      ["eq", ["category", "function_inauguration"]],
      ["eq", ["is_featured", true]],
    ]);
    expect(called("order")[0]).toEqual(["order", ["published_at", newest]]);
    expect(called("limit")).toEqual([["limit", [HOME_EVENTS * 2]]]);
  });

  it("shows ten, newest first, and leaves out an event without a photograph", async () => {
    const bare = row({ is_featured: true, post_media: [], published_at: "2026-12-30T00:00:00Z" });
    db.answer = [
      bare,
      ...Array.from({ length: 12 }, (_, i) =>
        row({ is_featured: true, published_at: `2026-12-${String(i + 10).padStart(2, "0")}T00:00:00Z` }),
      ),
    ];
    const shown = await getFeaturedEvents(PAGE.inaugurations);
    expect(shown).toHaveLength(HOME_EVENTS);
    expect(shown.some((event) => event.id === bare.id)).toBe(false);
    expect(shown[0]?.publishedAt).toBe("2026-12-21T00:00:00Z");
  });
});

describe("completed works", () => {
  const work = (change: Record<string, unknown> = {}) =>
    row({
      category: "development_work",
      project_status: "completed",
      completion_date: "2026-11-30",
      ...change,
    });
  const completedOnly = [
    ["eq", ["category", "development_work"]],
    ["eq", ["project_status", "completed"]],
  ];

  it("reads completed projects only: for the home page, the section page and one work", async () => {
    db.answer = [work({ is_featured: true })];
    expect(await getFeaturedEvents(PAGE.works)).toMatchObject([{ page: PAGE.works }]);
    expect(called("eq")).toEqual([...completedOnly, ["eq", ["is_featured", true]]]);
    expect(called("limit")).toEqual([["limit", [HOME_EVENTS * 2]]]);

    expect((await getEventsPage(PAGE.works, EVENT_BATCH)).items).toHaveLength(1);
    expect(called("eq")).toEqual(completedOnly);
    expect(called("range")).toEqual([["range", [EVENT_BATCH, 2 * EVENT_BATCH]]]);

    db.answer = work({ slug: "new-road" });
    expect(await getEventPage(PAGE.works, "new-road")).toMatchObject({ eventDate: "2026-11-30" });
    expect(called("eq")).toEqual([...completedOnly, ["eq", ["slug", "new-road"]]]);
  });

  it("never shows a project that is not completed, even if the database returned it", async () => {
    db.answer = [work({ project_status: "in_progress", is_featured: true })];
    expect(await getFeaturedEvents(PAGE.works)).toEqual([]);
    expect((await getEventsPage(PAGE.works, 0)).items).toEqual([]);
  });

  it("asks only for columns the public may see", async () => {
    db.answer = [];
    await getEventsPage(PAGE.works, 0);
    expect(String(called("select")[0]?.[1][0])).not.toMatch(/budget|source_url|created_by|\*/);
  });
});

describe("public meetings", () => {
  const meeting = (change: Record<string, unknown> = {}) =>
    row({ category: "public_meeting", event_date: "2026-12-20", ...change });
  const meetingsOnly = ["eq", ["category", "public_meeting"]];

  it("reads meetings only: for the home page, the section page and one meeting", async () => {
    db.answer = [meeting({ is_featured: true })];
    expect(await getFeaturedEvents(PAGE.meetings)).toMatchObject([{ page: PAGE.meetings }]);
    expect(called("eq")).toEqual([meetingsOnly, ["eq", ["is_featured", true]]]);

    expect((await getEventsPage(PAGE.meetings, 0)).items).toHaveLength(1);
    expect(called("eq")).toEqual([meetingsOnly]);

    db.answer = meeting({ slug: "ward-meeting" });
    expect(await getEventPage(PAGE.meetings, "ward-meeting")).toMatchObject({
      eventDate: "2026-12-20",
    });
    expect(called("eq")).toEqual([meetingsOnly, ["eq", ["slug", "ward-meeting"]]]);
  });
});

describe("upcoming projects", () => {
  const project = (change: Record<string, unknown> = {}) =>
    row({ category: "development_work", project_status: "in_progress", ...change });
  const open = [["in", ["project_status", ["proposed", "approved", "upcoming", "in_progress"]]]];

  it("reads projects that are not completed: for the home page, the section page and one project", async () => {
    db.answer = [project({ is_featured: true })];
    expect(await getFeaturedEvents(PAGE.upcoming)).toMatchObject([{ page: PAGE.upcoming }]);
    expect(called("eq")).toEqual([
      ["eq", ["category", "development_work"]],
      ["eq", ["is_featured", true]],
    ]);
    expect(called("in")).toEqual(open);
    expect(called("limit")).toEqual([["limit", [HOME_EVENTS * 2]]]);

    expect((await getEventsPage(PAGE.upcoming, EVENT_BATCH)).items).toHaveLength(1);
    expect(called("in")).toEqual(open);
    expect(called("range")).toEqual([["range", [EVENT_BATCH, 2 * EVENT_BATCH]]]);

    db.answer = project({ slug: "new-road" });
    expect(await getEventPage(PAGE.upcoming, "new-road")).toMatchObject({ slug: "new-road" });
    expect(called("in")).toEqual(open);
  });

  it("never shows a completed project, even if the database returned it", async () => {
    db.answer = [project({ project_status: "completed", is_featured: true })];
    expect(await getFeaturedEvents(PAGE.upcoming)).toEqual([]);
    expect((await getEventsPage(PAGE.upcoming, 0)).items).toEqual([]);
    db.answer = project({ project_status: "completed", slug: "finished-road" });
    expect(await getEventPage(PAGE.upcoming, "finished-road")).toBeNull();
  });
});

describe("the page of one event", () => {
  it("looks the event up by its address", async () => {
    db.answer = row({ slug: "bridge-opening", description_en: "Full text.\n\nSecond paragraph." });
    const page = await getEventPage(PAGE.inaugurations, "bridge-opening");
    expect(called("eq")).toContainEqual(["eq", ["slug", "bridge-opening"]]);
    expect(called("maybeSingle")).toHaveLength(1);
    expect(page?.description.en).toBe("Full text.\n\nSecond paragraph.");
    expect(page?.photos).toHaveLength(1);
  });

  it("finds nothing for an unknown, draft, archived or deleted event", async () => {
    db.answer = null;
    expect(await getEventPage(PAGE.inaugurations, "missing")).toBeNull();
    for (const change of [
      { publication_status: "draft" },
      { publication_status: "archived" },
      { deleted_at: "2026-12-22T00:00:00Z" },
    ]) {
      db.answer = row(change);
      expect(await getEventPage(PAGE.inaugurations, "hidden")).toBeNull();
    }
  });
});
