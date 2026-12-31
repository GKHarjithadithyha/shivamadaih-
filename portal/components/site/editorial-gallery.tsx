"use client";

import { type ReactNode, useRef, useState } from "react";

import { PAGE, SITE_PATHS } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";
import completedWorks from "@/public/gallery/completed-works/manifest.json";
import inaugurations from "@/public/gallery/inaugurations/manifest.json";
import publicMeetings from "@/public/gallery/public-meetings/manifest.json";
import type { BilingualText } from "@/types/domain";

import { AlbumCard, Mosaic, PhotoCount, Viewer } from "./gallery";

/** The photographs in public/gallery/<folder>/: full/, thumbs/ and manifest.json. */
const added = (
  folder: string,
  manifest: { id: string; width: number; height: number }[],
): SitePhoto[] =>
  manifest.map(({ id, width, height }) => ({
    url: `/gallery/${folder}/full/${id}.webp`,
    thumb: `/gallery/${folder}/thumbs/${id}.webp`,
    width,
    height,
    alt: { en: "", kn: "" },
    location: { en: "", kn: "" },
  }));

/**
 * Section pages shown as an editorial gallery. Another section needs an entry here, a case in
 * sections.tsx and its folder allowed in .gitignore. These photographs stay out of the bundled
 * albums, so the home page slideshow keeps its own set; the Gallery page adds them to the album of
 * their category.
 */
export const GALLERIES: Partial<
  Record<
    number,
    {
      title: BilingualText;
      /** The page's own introduction, in place of the home page slideshow's. */
      about?: BilingualText;
      photos: SitePhoto[];
    }
  >
> = {
  [PAGE.works]: {
    title: { en: "Completed Works", kn: "ಪೂರ್ಣಗೊಂಡ ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು" },
    photos: added("completed-works", completedWorks),
  },
  [PAGE.inaugurations]: {
    title: { en: "Functions & Inaugurations", kn: "ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಉದ್ಘಾಟನೆಗಳು" },
    about: {
      en: "A glimpse into public campaigns, inaugurations, foundation stone ceremonies, cultural celebrations and community programmes attended by R. Shivamadaiah across the constituency.",
      kn: "ಕ್ಷೇತ್ರದಾದ್ಯಂತ ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಭಾಗವಹಿಸಿದ ಸಾರ್ವಜನಿಕ ಪ್ರಚಾರ ಕಾರ್ಯಕ್ರಮಗಳು, ಉದ್ಘಾಟನಾ ಸಮಾರಂಭಗಳು, ಶಂಕುಸ್ಥಾಪನೆಗಳು, ಸಾಂಸ್ಕೃತಿಕ ಆಚರಣೆಗಳು ಹಾಗೂ ಸಮುದಾಯ ಕಾರ್ಯಕ್ರಮಗಳ ಒಂದು ಚಿತ್ರಣ.",
    },
    photos: added("inaugurations", inaugurations),
  },
  [PAGE.meetings]: {
    title: {
      en: "Public Meetings & Community Engagement",
      kn: "ಸಾರ್ವಜನಿಕ ಸಭೆಗಳು ಮತ್ತು ಜನಸಂಪರ್ಕ",
    },
    about: {
      en: "R. Shivamadaiah interacts with residents, senior citizens, youth and local organisations through public meetings and neighbourhood visits to understand civic concerns, community needs and local development priorities.",
      kn: "ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಸಾರ್ವಜನಿಕ ಸಭೆಗಳು ಹಾಗೂ ಸ್ಥಳೀಯ ಭೇಟಿಗಳ ಮೂಲಕ ನಿವಾಸಿಗಳು, ಹಿರಿಯ ನಾಗರಿಕರು, ಯುವಜನರು ಮತ್ತು ಸ್ಥಳೀಯ ಸಂಘಟನೆಗಳೊಂದಿಗೆ ಸಂವಾದ ನಡೆಸಿ, ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆಗಳು, ಜನರ ಅಗತ್ಯಗಳು ಹಾಗೂ ಸ್ಥಳೀಯ ಅಭಿವೃದ್ಧಿಯ ಆದ್ಯತೆಗಳನ್ನು ಅರಿಯುತ್ತಾರೆ.",
    },
    photos: added("public-meetings", publicMeetings),
  },
  // Projects are published in the admin panel; there are no photographs to add to them.
  [PAGE.upcoming]: { title: { en: "Upcoming Projects", kn: "ಮುಂಬರುವ ಯೋಜನೆಗಳು" }, photos: [] },
};

const BATCH = 12;

/**
 * One category: its entries, the office's albums, then the bundled photographs, twelve at a time.
 */
export function EditorialGallery({
  page,
  published,
  albums,
  about,
  kn,
  lead,
}: {
  page: number;
  /** Photographs of the bundled album; they come first in the mosaic. */
  published: SitePhoto[];
  /** Albums the office made for this page. */
  albums: SitePost[];
  about: string;
  kn: boolean;
  /** Shown between the introduction and the photographs. */
  lead?: ReactNode;
}) {
  const [limit, setLimit] = useState(BATCH);
  const [view, setView] = useState<{ post: SitePost; index: number }>();
  const grid = useRef<HTMLDivElement>(null);
  const gallery = GALLERIES[page];
  if (!gallery) return null;
  const title = pick(gallery.title, kn);
  // One post for the viewer to page through, each address listed once.
  const post: SitePost = {
    id: `editorial-${page}`,
    page,
    title: gallery.title,
    description: { en: "", kn: "" },
    tags: [],
    photos: [
      ...new Map([...published, ...gallery.photos].map((photo) => [photo.url, photo])).values(),
    ],
    isStory: false,
  };

  const total = albums.reduce((sum, album) => sum + album.photos.length, post.photos.length);

  function loadMore() {
    const first = limit;
    setLimit(limit + BATCH);
    // Keyboard users carry on from the first new photograph.
    requestAnimationFrame(() =>
      grid.current?.querySelectorAll("button")[first]?.focus({ preventScroll: true }),
    );
  }

  return (
    <div className="editorial" data-category={SITE_PATHS[page]}>
      {/* Not a <header>: the site styles that element as the sticky top bar. */}
      <div className="editorialHead">
        <div className="albumTitle">
          <h1>{title}</h1>
          {total > 0 && <PhotoCount count={total} kn={kn} />}
        </div>
        <p>{gallery.about ? pick(gallery.about, kn) : about}</p>
      </div>
      {lead}
      {albums.length > 0 && (
        <section className="eventList" aria-labelledby="album-list-heading">
          <h2 id="album-list-heading">{kn ? "ಚಿತ್ರಸಂಪುಟಗಳು" : "Photo albums"}</h2>
          <div className="albumGrid">
            {albums.map((album) => (
              <AlbumCard
                key={album.id}
                post={album}
                kn={kn}
                onOpen={() => setView({ post: album, index: -1 })}
              />
            ))}
          </div>
        </section>
      )}
      <Mosaic
        ref={grid}
        post={post}
        kn={kn}
        limit={limit}
        onOpen={(index) => setView({ post, index })}
      />
      {post.photos.length > limit && (
        <button className="btn editorialMore" onClick={loadMore}>
          {kn ? "ಇನ್ನಷ್ಟು ಚಿತ್ರಗಳು" : "Load more"}
        </button>
      )}
      {view && (
        <Viewer
          // The mosaic may have grown since it was opened.
          view={view.post.id === post.id ? { ...view, post } : view}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={view.post.id !== post.id}
          plain={view.post.id === post.id}
        />
      )}
    </div>
  );
}
