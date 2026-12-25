import { expect, it } from "vitest";

import { mergeSiteContent } from "@/modules/site/merge";
import { PAGE } from "@/modules/site/pages";
import { STATIC_ALBUMS } from "@/modules/site/static-content";
import type { SitePost } from "@/modules/site/types";
import { stableUuid } from "@/scripts/gallery-plan";

const work = STATIC_ALBUMS.find((album) => album.page === PAGE.works)!;
const original = work.photos[0]!;
const bucket = "https://example.test/storage/v1/object/public/public-portfolio";
const copy = { ...original, url: bucket + original.url };
const extra = { ...original, url: bucket + "/office.webp" };
const cms = { ...work, curated: false, id: "cms", photos: [copy], coverUrl: copy.url };
const post: SitePost = { ...cms, id: "post", page: PAGE.works, tags: [], isStory: false };

it.each([PAGE.home, PAGE.gallery])("includes all bundled albums on page %i", (page) => {
  const { albums } = mergeSiteContent(page, [], []);
  expect(albums).toEqual(STATIC_ALBUMS);
  expect(albums.flatMap((album) => album.photos)).toHaveLength(30);
});

it("scopes albums and posts to their sections", () => {
  for (const album of STATIC_ALBUMS) {
    expect(mergeSiteContent(album.page!, [], []).albums).toEqual([album]);
  }
  expect(mergeSiteContent(PAGE.upcoming, [cms], [post])).toEqual({ albums: [], posts: [] });
  expect(mergeSiteContent(PAGE.news, [], []).albums).toEqual([]);
});

it("shows the office's own albums and posts as they are, after the bundled ones", () => {
  expect(mergeSiteContent(PAGE.works, [cms], [post])).toEqual({
    albums: [work, cms],
    posts: [post],
  });
});

it("folds an imported copy into its bundled album and keeps what the office added", () => {
  const id = stableUuid(`gallery-album:${work.id}`);
  for (const photos of [[copy, extra], [extra]]) {
    const result = mergeSiteContent(PAGE.works, [{ ...cms, id, photos }], []);
    expect(result.albums).toEqual([{ ...work, photos: [...work.photos, extra] }]);
  }
  expect(mergeSiteContent(PAGE.works, [{ ...cms, id }], []).albums).toEqual([work]);
  // The bundled list itself is never changed.
  expect(work.photos).toHaveLength(10);
});

it("leaves complaint stories intact", () => {
  const story = { ...post, isStory: true };
  expect(mergeSiteContent(PAGE.complaints, [], [post, story])).toEqual({
    albums: [],
    posts: [story],
  });
});
