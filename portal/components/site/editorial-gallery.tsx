"use client";

import Image from "next/image";
import { type ReactNode, useRef, useState } from "react";

import { PAGE } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";
import completedWorks from "@/public/gallery/completed-works/manifest.json";
import inaugurations from "@/public/gallery/inaugurations/manifest.json";
import publicMeetings from "@/public/gallery/public-meetings/manifest.json";
import type { BilingualText } from "@/types/domain";

import { Viewer } from "./gallery";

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
 * albums, so the home page slideshow and the Gallery page keep their own set.
 */
export const GALLERIES: Partial<
  Record<
    number,
    {
      title: BilingualText;
      /** The page's own introduction, in place of the home page slideshow's. */
      about?: BilingualText;
      /** 4:3 frames in place of square ones, so people at the sides of a group stay in. */
      landscape?: boolean;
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
    landscape: true,
    photos: added("public-meetings", publicMeetings),
  },
  // Projects are published in the admin panel; there are no photographs to add to them.
  [PAGE.upcoming]: { title: { en: "Upcoming Projects", kn: "ಮುಂಬರುವ ಯೋಜನೆಗಳು" }, photos: [] },
};

/**
 * The middle of a panorama, cut to the shape of its tile, because its small copy is too short for
 * one. A panorama without an entry is resized from the full photograph, which costs more to load.
 */
export const TILES: Record<string, string | undefined> = {
  "/gallery/inauguration-04.webp": "/gallery/inauguration-04-tile.webp",
  "/gallery/inauguration-06.webp": "/gallery/inauguration-06-tile.webp",
  "/gallery/public-meetings/full/0d5bbd559a93aa11dc122d11.webp":
    "/gallery/public-meetings/tiles/0d5bbd559a93aa11dc122d11.webp",
};

const BATCH = 12;

/** Heading, introduction and photographs, twelve at a time, with a full-screen view. */
export function EditorialGallery({
  page,
  published,
  about,
  kn,
  lead,
}: {
  page: number;
  /** Photographs the office already publishes for this page; they are listed first. */
  published: SitePhoto[];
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

  function loadMore() {
    const first = limit;
    setLimit(limit + BATCH);
    // Keyboard users carry on from the first new photograph.
    requestAnimationFrame(() =>
      grid.current?.querySelectorAll("button")[first]?.focus({ preventScroll: true }),
    );
  }

  return (
    <div className="editorial">
      {/* Not a <header>: the site styles that element as the sticky top bar. */}
      <div className="editorialHead">
        <h1>{title}</h1>
        <p>{gallery.about ? pick(gallery.about, kn) : about}</p>
      </div>
      {lead}
      <div
        ref={grid}
        className={gallery.landscape ? "editorialGrid editorialGridLandscape" : "editorialGrid"}
      >
        {post.photos.slice(0, limit).map((photo, index) => {
          const wide = photo.width > 2 * photo.height;
          const thumb = TILES[photo.url] ?? (wide ? undefined : photo.thumb);
          // A portrait loses height in a 4:3 frame: keep the upper part, where the faces are.
          const upper = gallery.landscape && photo.height > photo.width;
          return (
            <button key={photo.url} onClick={() => setView({ post, index })}>
              <Image
                src={thumb ?? photo.url}
                unoptimized={!!thumb}
                alt={pick(photo.alt, kn) || `${title} ${index + 1}`}
                width={photo.width}
                height={photo.height}
                style={upper ? { objectPosition: "50% 20%" } : undefined}
                sizes={
                  wide
                    ? "(max-width:700px) 110vw, 650px"
                    : "(max-width:700px) 48vw, (max-width:950px) 32vw, 280px"
                }
              />
            </button>
          );
        })}
      </div>
      {post.photos.length > limit && (
        <button className="btn editorialMore" onClick={loadMore}>
          {kn ? "ಇನ್ನಷ್ಟು ಚಿತ್ರಗಳು" : "Load more"}
        </button>
      )}
      {view && (
        <Viewer
          view={{ ...view, post }}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={false}
          plain
        />
      )}
    </div>
  );
}
