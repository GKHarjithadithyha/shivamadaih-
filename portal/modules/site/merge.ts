import { GALLERY_BUCKET, stableUuid } from "@/scripts/gallery-plan";

import { PAGE } from "./pages";
import { STATIC_ALBUMS } from "./static-content";
import type { SiteData, SitePhoto, SitePost } from "./types";

/** Ids that `scripts/import-gallery.ts` gives its copies of the bundled albums. */
const imports = new Map(
  STATIC_ALBUMS.map((album) => [stableUuid(`gallery-album:${album.id}`), album.id]),
);
const bundledUrls = new Set(STATIC_ALBUMS.flatMap((album) => album.photos.map(({ url }) => url)));

/** The import keeps the file at the same path inside the public bucket. */
const isCopy = ({ url }: SitePhoto) => {
  const [, path] = url.split(`/storage/v1/object/public/${GALLERY_BUCKET}`);
  return path !== undefined && bundledUrls.has(path);
};

/**
 * The bundled albums, then what the office published. Only an imported copy of a bundled album is
 * folded into it; everything the office made itself shows as made.
 */
export function mergeSiteContent(page: number, cms: SiteData["albums"], posts: SitePost[]) {
  if (page === PAGE.complaints) {
    return { albums: [], posts: posts.filter((post) => post.isStory) };
  }

  const all = page === PAGE.home || page === PAGE.gallery;
  const visible = (item: { page: number | null }) => all || item.page === page;
  const albums = STATIC_ALBUMS.filter(visible).map((album) => ({
    ...album,
    photos: [...album.photos],
  }));

  for (const album of cms) {
    const original = imports.get(album.id);
    if (!original) {
      if (visible(album)) albums.push(album);
      continue;
    }
    // Photographs the office added to the copy are new; the rest are already shown.
    albums
      .find((item) => item.id === original)
      ?.photos.push(...album.photos.filter((photo) => !isCopy(photo)));
  }

  return { albums, posts: posts.filter(visible) };
}
