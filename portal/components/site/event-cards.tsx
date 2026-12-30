"use client";

import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import { EVENT_BATCH, eventHref, formatEventDate, type SiteEvent } from "@/modules/site/events";
import { type EventSection, PAGE } from "@/modules/site/pages";
import { pick } from "@/modules/site/types";

import { rememberOrigin } from "./event-origin";
import { small } from "./gallery";
import { SiteLink } from "./site-link";

interface More {
  /** The first batch these belong to: a new first batch starts the list again. */
  head: string;
  items: SiteEvent[];
  /** Batches loaded behind the first one. */
  pages: number;
  more: boolean;
}

/**
 * What a visitor has loaded behind the first batch, kept while the site stays open: Back from an
 * event then finds the list as it was left, and the browser puts the page at the same place.
 */
const loaded = new Map<string, More>();

/** Words of each section, and the last part of the address of its further batches. */
type Text = readonly [en: string, kn: string];
const SECTIONS: Record<EventSection, { batches: string; heading: Text; more: Text; error: Text }> =
  {
    [PAGE.inaugurations]: {
      batches: "events",
      heading: ["Latest events", "ಇತ್ತೀಚಿನ ಕಾರ್ಯಕ್ರಮಗಳು"],
      more: ["Load more events", "ಇನ್ನಷ್ಟು ಕಾರ್ಯಕ್ರಮಗಳು"],
      error: [
        "Could not load more events. Please try again.",
        "ಇನ್ನಷ್ಟು ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      ],
    },
    [PAGE.works]: {
      batches: "works",
      heading: ["Latest works", "ಇತ್ತೀಚಿನ ಕಾಮಗಾರಿಗಳು"],
      more: ["Load more works", "ಇನ್ನಷ್ಟು ಕಾಮಗಾರಿಗಳು"],
      error: [
        "Could not load more works. Please try again.",
        "ಇನ್ನಷ್ಟು ಕಾಮಗಾರಿಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      ],
    },
    [PAGE.meetings]: {
      batches: "meetings",
      heading: ["Latest meetings", "ಇತ್ತೀಚಿನ ಸಭೆಗಳು"],
      more: ["Load more meetings", "ಇನ್ನಷ್ಟು ಸಭೆಗಳು"],
      error: [
        "Could not load more meetings. Please try again.",
        "ಇನ್ನಷ್ಟು ಸಭೆಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      ],
    },
    [PAGE.upcoming]: {
      batches: "projects",
      heading: ["Latest projects", "ಇತ್ತೀಚಿನ ಯೋಜನೆಗಳು"],
      more: ["Load more projects", "ಇನ್ನಷ್ಟು ಯೋಜನೆಗಳು"],
      error: [
        "Could not load more projects. Please try again.",
        "ಇನ್ನಷ್ಟು ಯೋಜನೆಗಳನ್ನು ತರಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      ],
    },
  };

function Card({ event, kn }: { event: SiteEvent; kn: boolean }) {
  const [broken, setBroken] = useState(false);
  const date = formatEventDate(event.eventDate, kn);
  const place = pick(event.location, kn);
  return (
    <li>
      <SiteLink
        className="eventCard"
        href={eventHref(event, kn)}
        // A page is made on its first visit: twelve cards must not ask for twelve at once.
        prefetch={false}
        onClick={rememberOrigin}
      >
        <span className="eventThumb">
          {event.cover && !broken ? (
            <Image
              {...small(event.cover)}
              alt=""
              fill
              sizes="(max-width:700px) 46vw, (max-width:1000px) 31vw, 22vw"
              onError={() => setBroken(true)}
            />
          ) : (
            <ImageOff aria-hidden />
          )}
        </span>
        {event.status && <span className="eventStatus">{pick(event.status, kn)}</span>}
        <strong>{pick(event.title, kn)}</strong>
        {(date || place) && (
          <span className="eventFacts">
            {date && (
              <span>
                {event.page === PAGE.upcoming && (kn ? "ಆರಂಭ: " : "Start: ")}
                <time dateTime={event.eventDate ?? undefined}>{date}</time>
              </span>
            )}
            {place && <span>{place}</span>}
          </span>
        )}
      </SiteLink>
    </li>
  );
}

/**
 * What the office published in one section, newest first, as compact cards: twelve to start with,
 * and twelve more for every "Load more". Nothing is drawn while there is nothing.
 */
export function EventCards({
  events,
  more,
  kn,
}: {
  events: SiteEvent[];
  more: boolean;
  kn: boolean;
}) {
  const head = events.map((event) => event.id).join();
  const [state, setState] = useState(() => loaded.get(head));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState("");
  const list = useRef<HTMLUListElement>(null);
  if (!events[0]) return null;
  const text = SECTIONS[events[0].page];
  const t = (key: "heading" | "more" | "error") => text[key][kn ? 1 : 0];

  const extra = state?.head === head ? state : undefined;
  const shown = [...events, ...(extra?.items ?? [])];
  const hasMore = extra ? extra.more : more;
  // The kinds of work the office filed these entries under. One kind alone filters nothing.
  const kinds = [
    ...new Map(
      shown.flatMap((event) => event.tags ?? []).map((tag) => [pick(tag, false), tag]),
    ).values(),
  ];
  const visible = kind
    ? shown.filter((event) => event.tags?.some((tag) => pick(tag, false) === kind))
    : shown;

  async function loadMore() {
    setBusy(true);
    setFailed(false);
    const pages = (extra?.pages ?? 0) + 1;
    try {
      const response = await fetch(`/api/v1/site/${text.batches}/${EVENT_BATCH * pages}`);
      if (!response.ok) throw new Error(String(response.status));
      const next = (await response.json()) as { items: SiteEvent[]; more: boolean };
      // A new event may have moved the others down: none is listed twice.
      const known = new Set(shown.map((event) => event.id));
      const added: More = {
        head,
        items: [...(extra?.items ?? []), ...next.items.filter((event) => !known.has(event.id))],
        pages,
        more: next.more,
      };
      loaded.set(head, added);
      setState(added);
      // Keyboard users carry on from the first new card.
      requestAnimationFrame(() =>
        list.current?.querySelectorAll("a")[visible.length]?.focus({ preventScroll: true }),
      );
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="eventList" aria-labelledby="event-list-heading">
      <h2 id="event-list-heading">{t("heading")}</h2>
      {kinds.length > 1 && (
        <div className="albumFilters galleryFilters">
          {[null, ...kinds].map((tag) => {
            const id = tag ? pick(tag, false) : "";
            return (
              <button key={id} aria-pressed={kind === id} onClick={() => setKind(id)}>
                {tag ? pick(tag, kn) : kn ? "ಎಲ್ಲವೂ" : "All"}
              </button>
            );
          })}
        </div>
      )}
      <ul ref={list} className="eventGrid">
        {visible.map((event) => (
          <Card key={event.id} event={event} kn={kn} />
        ))}
      </ul>
      {failed && (
        <p className="eventError" role="status">
          {t("error")}
        </p>
      )}
      {hasMore && (
        <button className="btn editorialMore" disabled={busy} aria-busy={busy} onClick={loadMore}>
          {t("more")}
        </button>
      )}
    </section>
  );
}
