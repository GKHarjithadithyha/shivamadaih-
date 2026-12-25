/** The curated photographs that ship with the site. Not editable in the admin panel. */
import manifest from "@/public/gallery/manifest.json";

import { PAGE } from "./pages";
import type { SiteData, SitePhoto } from "./types";

const PAGE_OF: Record<string, number> = {
  Work: PAGE.works,
  Inauguration: PAGE.inaugurations,
  "Public Meeting": PAGE.meetings,
};

const images = new Map(manifest.images.map((image) => [image.id, image]));

function photo(id: string): SitePhoto[] {
  const image = images.get(id);
  if (!image?.approved) return [];
  return [
    {
      url: `/gallery/${id}.webp`,
      thumb: `/gallery/${id}-sm.webp`,
      width: image.width,
      height: image.height,
      // Empty alt text falls back to the album title and the number of the photograph.
      alt: { en: "", kn: "" },
      location: {
        en: "location" in image ? (image.location ?? "") : "",
        kn: "locationKn" in image ? (image.locationKn ?? "") : "",
      },
    },
  ];
}

export const STATIC_ALBUMS: SiteData["albums"] = manifest.albums.map((album) => {
  const photos = album.photos.flatMap(photo);
  return {
    id: album.id,
    title: { en: album.title, kn: album.titleKn },
    description: { en: "", kn: "" },
    eventDate: null,
    page: PAGE_OF[album.category] ?? null,
    photos,
    coverUrl: photos[0]?.url ?? null,
    curated: true,
  };
});
