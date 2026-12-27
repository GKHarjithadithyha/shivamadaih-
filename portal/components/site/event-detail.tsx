"use client";

import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { type MouseEvent, useState } from "react";

import { formatEventDate, type SiteEventPage } from "@/modules/site/events";
import { type EventSection, locate, PAGE, pageHref } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";

import { Rich } from "./collection";
import { cameFrom } from "./event-origin";
import { small, Viewer } from "./gallery";
import { SiteLink } from "./site-link";

/** The links back to each section: above the page, and at its end. English, Kannada. */
const LINKS: Record<EventSection, { back: [string, string]; all: [string, string] }> = {
  [PAGE.works]: {
    back: ["Back to Completed Works", "ಪೂರ್ಣಗೊಂಡ ಕಾಮಗಾರಿಗಳಿಗೆ ಹಿಂತಿರುಗಿ"],
    all: ["Explore all works", "ಎಲ್ಲಾ ಕಾಮಗಾರಿಗಳನ್ನು ನೋಡಿ"],
  },
  [PAGE.inaugurations]: {
    back: [
      "Back to Functions & Inaugurations",
      "ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಉದ್ಘಾಟನೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ",
    ],
    all: ["Explore all inaugurations", "ಎಲ್ಲಾ ಉದ್ಘಾಟನೆಗಳನ್ನು ನೋಡಿ"],
  },
  [PAGE.meetings]: {
    back: ["Back to Public Meetings", "ಸಾರ್ವಜನಿಕ ಸಭೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ"],
    all: ["Explore all public meetings", "ಎಲ್ಲಾ ಸಾರ್ವಜನಿಕ ಸಭೆಗಳನ್ನು ನೋಡಿ"],
  },
  [PAGE.upcoming]: {
    back: ["Back to Upcoming Projects", "ಮುಂಬರುವ ಯೋಜನೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ"],
    all: ["Explore all upcoming projects", "ಎಲ್ಲಾ ಮುಂಬರುವ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ"],
  },
};

/** A photograph that opens full screen. One that cannot be loaded leaves no empty frame behind. */
function Tile({
  photo,
  alt,
  className,
  sizes,
  cover = false,
  onOpen,
}: {
  photo: SitePhoto;
  alt: string;
  className: string;
  sizes: string;
  cover?: boolean;
  onOpen: () => void;
}) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <button className={className} onClick={onOpen}>
      <Image
        {...small(photo)}
        alt={alt}
        width={photo.width}
        height={photo.height}
        sizes={sizes}
        priority={cover}
        onError={() => setGone(true)}
      />
    </button>
  );
}

/**
 * The page of one published event, completed work, public meeting or upcoming project: its cover,
 * name, status, date and place, the full description, and the other photographs. The language comes
 * from the address, like every page.
 */
export function EventDetail({ event }: { event: SiteEventPage }) {
  const { kn } = locate(usePathname());
  const [view, setView] = useState<{ post: SitePost; index: number }>();
  const t = (en: string, knText: string) => (kn ? knText : en);
  const links = LINKS[event.page];
  const category = pageHref(event.page, kn);
  const title = pick(event.title, kn);
  const date = formatEventDate(event.eventDate, kn);
  const place = pick(event.location, kn);
  const description = pick(event.description, kn);
  const project = event.page === PAGE.upcoming;
  const tags = project ? event.tags.map((tag) => pick(tag, kn)).join(" · ") : "";
  const [cover, ...others] = event.photos;
  // One post for the viewer to page through: the cover first, then the others.
  const post: SitePost = {
    id: event.id,
    page: event.page,
    title: event.title,
    description: event.description,
    tags: [],
    photos: event.photos,
    isStory: false,
  };
  const altOf = (photo: SitePhoto, index: number) => pick(photo.alt, kn) || `${title} ${index + 1}`;

  // Opened from the list: go back in the history, so the browser puts the list where it was left.
  function back(click: MouseEvent) {
    if (history.length > 1 && cameFrom(category)) {
      click.preventDefault();
      history.back();
    }
  }

  return (
    <div className="wrap inner eventPage">
      <SiteLink className="eventBack" href={category} onClick={back}>
        <ArrowLeft size={18} aria-hidden />
        {t(...links.back)}
      </SiteLink>
      <article>
        {cover && (
          <Tile
            cover
            photo={cover}
            alt={altOf(cover, 0)}
            className="eventCover"
            sizes="(max-width:700px) 100vw, 880px"
            onOpen={() => setView({ post, index: 0 })}
          />
        )}
        <h1>{title}</h1>
        {(event.status || date || place) && (
          <p className="eventWhen">
            {event.status && <span className="eventStatus">{pick(event.status, kn)}</span>}
            {date && (
              <span>
                <CalendarDays size={18} aria-hidden />
                {event.page === PAGE.works && `${t("Completed:", "ಪೂರ್ಣಗೊಂಡ ದಿನಾಂಕ:")} `}
                {project && `${t("Start date:", "ಆರಂಭ ದಿನಾಂಕ:")} `}
                <time dateTime={event.eventDate ?? undefined}>{date}</time>
              </span>
            )}
            {place && (
              <span>
                <MapPin size={18} aria-hidden />
                {place}
              </span>
            )}
          </p>
        )}
        {tags && <p className="eventTags">{tags}</p>}
        {description && <Rich text={description} />}
        {others.length > 0 && (
          <div className="eventPhotos">
            {others.map((photo, index) => (
              <Tile
                key={photo.url}
                photo={photo}
                alt={altOf(photo, index + 1)}
                className="eventPhoto"
                sizes="(max-width:700px) 48vw, (max-width:1000px) 32vw, 280px"
                onOpen={() => setView({ post, index: index + 1 })}
              />
            ))}
          </div>
        )}
        <SiteLink className="btn outlineBtn eventAll" href={category}>
          {t(...links.all)} <ArrowRight size={18} aria-hidden />
        </SiteLink>
      </article>
      {view && (
        <Viewer
          view={view}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={false}
        />
      )}
    </div>
  );
}
