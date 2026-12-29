"use client";

import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Images,
  MapPin,
  Pause,
  Play,
  X,
  ZoomIn,
} from "lucide-react";
import Image from "next/image";
import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  coverPost,
  eventHref,
  formatEventDate,
  type SiteEvent,
  slideItems,
} from "@/modules/site/events";
import { PAGE } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";

import { rememberOrigin } from "./event-origin";
import { SiteLink } from "./site-link";

const FILTERS = [
  [0, "All Activities", "ಎಲ್ಲವೂ"],
  [PAGE.works, "Development Works", "ಅಭಿವೃದ್ಧಿ ಕಾರ್ಯಗಳು"],
  [PAGE.inaugurations, "Inaugurations", "ಉದ್ಘಾಟನೆ"],
  [PAGE.meetings, "Public Meetings", "ಜನಸಭೆ"],
  [PAGE.gallery, "Photo Albums", "ಚಿತ್ರಸಂಪುಟಗಳು"],
] as const;

const categoryName = (page: number, kn: boolean) =>
  FILTERS.find(([id]) => id === page)?.[kn ? 2 : 1] ?? "";

/** Bundled photographs have a ready-made small copy; Next.js resizes uploaded ones. */
export const small = (photo: SitePhoto) => ({
  src: photo.thumb ?? photo.url,
  unoptimized: !!photo.thumb,
});

const photoAlt = (photo: SitePhoto, post: SitePost, index: number, kn: boolean) =>
  pick(photo.alt, kn) || `${pick(post.title, kn)} ${index + 1}`;

/** Where the photograph was taken, when the office recorded it. */
function Place({ photo, kn }: { photo: SitePhoto; kn: boolean }) {
  const place = pick(photo.location, kn);
  return place ? (
    <span className="photoPlace">
      <MapPin size={15} aria-hidden />
      {place}
    </span>
  ) : null;
}

/** `index` -1 shows every photograph of the post; 0 and up shows one of them. */
interface View {
  post: SitePost;
  index: number;
}

/** Full-screen photographs with arrow keys, swipe and zoom. */
export function Viewer({
  view,
  kn,
  onView,
  onClose,
  hasOverview,
  plain = false,
}: {
  view: View;
  kn: boolean;
  onView: (view: View) => void;
  onClose: () => void;
  hasOverview: boolean;
  /** No visible title or counter, and a downward swipe closes. */
  plain?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(false);
  const { post, index } = view;
  const photo = post.photos[index];
  const count = post.photos.length;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function show(next: number) {
    setZoom(false);
    onView({ post, index: next });
  }
  const step = (by: number) => show((index + by + count) % count);

  return (
    <dialog
      aria-label={kn ? "ಚಿತ್ರಸಂಪುಟ" : "Gallery"}
      ref={dialog}
      onClose={onClose}
      onKeyDown={(event) => {
        if (photo && event.key === "ArrowRight") step(1);
        if (photo && event.key === "ArrowLeft") step(-1);
      }}
    >
      <div className="viewerTools flex items-center justify-between p-4">
        <strong aria-live="polite">
          <span className={plain ? "sr-only" : undefined}>
            {pick(post.title, kn)} {photo && `${index + 1} / ${count}`}
          </span>
          {photo && <Place photo={photo} kn={kn} />}
        </strong>
        {photo && (
          <button
            aria-label={kn ? "ಹಿಗ್ಗಿಸಿ" : "Zoom"}
            aria-pressed={zoom}
            onClick={() => setZoom(!zoom)}
          >
            <ZoomIn />
          </button>
        )}
        <button
          autoFocus
          aria-label={kn ? "ಮುಚ್ಚಿ" : "Close"}
          onClick={() => (photo && hasOverview ? show(-1) : dialog.current?.close())}
        >
          <X />
        </button>
      </div>
      {photo ? (
        <div className={count === 1 ? "viewer single" : "viewer"}>
          <button
            hidden={count === 1}
            aria-label={kn ? "ಹಿಂದಿನ" : "Previous"}
            onClick={() => step(-1)}
          >
            <ChevronLeft />
          </button>
          <div
            className="overflow-auto"
            onTouchStart={({ touches }) => {
              const first = touches[0];
              touch.current =
                first && touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
            }}
            onTouchCancel={() => {
              touch.current = null;
            }}
            onTouchEnd={({ changedTouches }) => {
              const start = touch.current;
              const end = changedTouches[0];
              touch.current = null;
              if (!start || !end || zoom) return;
              const dx = start.x - end.clientX;
              const dy = start.y - end.clientY;
              if (plain) {
                // A pinched view is being panned, not swiped.
                if ((window.visualViewport?.scale ?? 1) > 1.05) return;
                if (dy < -80 && -dy > Math.abs(dx) * 1.4) return dialog.current?.close();
              }
              if (count > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4)
                step(Math.sign(dx));
            }}
          >
            <Image
              key={photo.url}
              className={zoom ? "zoom" : ""}
              src={photo.url}
              alt={photoAlt(photo, post, index, kn)}
              width={photo.width}
              height={photo.height}
              unoptimized
              // The small copy, usually loaded already, shows until the full photograph arrives.
              style={{ background: photo.thumb && `url(${photo.thumb}) center/contain no-repeat` }}
            />
          </div>
          <button hidden={count === 1} aria-label={kn ? "ಮುಂದಿನ" : "Next"} onClick={() => step(1)}>
            <ChevronRight />
          </button>
        </div>
      ) : (
        <div className="cards">
          {post.photos.map((item, i) => (
            <button key={item.url} className="placeTile" onClick={() => show(i)}>
              <Image
                {...small(item)}
                alt={photoAlt(item, post, i, kn)}
                width={item.width}
                height={item.height}
                sizes="(max-width:700px) 48vw, 300px"
              />
              <Place photo={item} kn={kn} />
            </button>
          ))}
        </div>
      )}
    </dialog>
  );
}

/** Every photograph of one post or album. */
export function PhotoGrid({
  post,
  kn,
  heading = false,
  preview = false,
  preferredPhotos = [],
}: {
  post: SitePost;
  kn: boolean;
  heading?: boolean;
  preview?: boolean;
  preferredPhotos?: readonly string[];
}) {
  const [view, setView] = useState<View>();
  const count = `${post.photos.length} ${kn ? "ಚಿತ್ರಗಳು" : post.photos.length === 1 ? "photo" : "photos"}`;
  const photos = post.photos.map((photo, index) => ({ photo, index }));
  const featured = preferredPhotos.flatMap(
    (url) => photos.find(({ photo }) => photo.url === url) ?? [],
  );
  const shown = preview
    ? [...featured, ...photos.filter((item) => !featured.includes(item))].slice(0, 3)
    : photos;
  return (
    <>
      {(heading || !preview) && (
        <div className="mb-4 flex items-center gap-3 text-sm">
          {heading && <strong>{pick(post.title, kn)}</strong>}
          {!preview && count}
        </div>
      )}
      <div
        className={preview ? "work-grid homePhotoGrid" : "work-grid"}
        data-photos={preview ? shown.length : undefined}
      >
        {shown.map(({ photo, index }, position) => (
          <button key={photo.url} onClick={() => setView({ post, index })}>
            <Image
              className="thumb"
              {...(preview ? { src: photo.url } : small(photo))}
              alt={photoAlt(photo, post, index, kn)}
              width={photo.width}
              height={photo.height}
              sizes={
                preview
                  ? position === 0
                    ? "(max-width:480px) 92vw, (max-width:1350px) 57vw, 750px"
                    : "(max-width:480px) 45vw, (max-width:1350px) 36vw, 490px"
                  : "(max-width:600px) 48vw, (max-width:950px) 32vw, 20vw"
              }
            />
            <Place photo={photo} kn={kn} />
          </button>
        ))}
      </div>
      {preview && (
        <button className="homeTextLink homeAlbumLink" onClick={() => setView({ post, index: -1 })}>
          {kn ? "ಚಿತ್ರಸಂಪುಟ ನೋಡಿ" : "View album"} ({count}) <ArrowRight size={16} aria-hidden />
        </button>
      )}
      {view && (
        <Viewer
          view={{ ...view, post }}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={preview}
        />
      )}
    </>
  );
}

/**
 * One album as a strip that drifts sideways on its own. It pauses while the visitor hovers,
 * touches or focuses it, and stays still for reduced motion.
 */
export function PhotoStrip({
  album,
  kn,
  heading = true,
  captions,
}: {
  album: SitePost;
  kn: boolean;
  heading?: boolean;
  captions?: Record<string, [string, string]>;
}) {
  const track = useRef<HTMLDivElement>(null);
  const hold = useRef(0);
  const [reduced, setReduced] = useState(true);
  const [view, setView] = useState<View>();
  const open = view !== undefined;

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || open || reduced) return;
    let frame = 0;
    let last = 0;
    let x = el.scrollLeft;
    let cycle = 0;
    // The photos are listed twice; one cycle is the distance to the first copy.
    const measure = () => {
      const first = el.children[0];
      const copy = el.children[el.children.length / 2];
      if (first && copy)
        cycle = copy.getBoundingClientRect().left - first.getBoundingClientRect().left;
    };
    const size = new ResizeObserver(measure);
    size.observe(el);
    const hover = matchMedia("(hover: hover)");
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(now - last, 50);
      last = now;
      const paused =
        !cycle ||
        document.hidden ||
        now < hold.current ||
        el.matches(":active, :focus-within") ||
        (hover.matches && el.matches(":hover"));
      if (paused) {
        x = el.scrollLeft;
        return;
      }
      if (Math.abs(el.scrollLeft - x) > 1) x = el.scrollLeft;
      x = (x + dt * 0.034) % cycle;
      el.scrollLeft = x;
    };
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [open, reduced]);

  function move(direction: number) {
    const el = track.current;
    const [first, second] = [el?.children[0], el?.children[1]];
    if (!el || !first || !second) return;
    hold.current = performance.now() + 1300;
    const width = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const end = el.scrollWidth - el.clientWidth;
    if (!reduced) {
      const cycle = (width * el.children.length) / 2;
      if (direction < 0 && el.scrollLeft < width) el.scrollLeft += cycle;
      if (direction > 0 && el.scrollLeft + width > end) el.scrollLeft -= cycle;
    }
    const left =
      direction > 0 && el.scrollLeft >= end - 2
        ? 0
        : direction < 0 && el.scrollLeft <= 2
          ? end
          : el.scrollLeft + direction * width;
    el.scrollTo({ left, behavior: reduced ? "instant" : "smooth" });
  }

  const thumbnails = (copy: boolean) =>
    album.photos.map((photo, index) => (
      <button
        key={(copy ? "copy:" : "") + photo.url}
        aria-hidden={copy || undefined}
        tabIndex={copy ? -1 : 0}
        onClick={() => setView({ post: album, index })}
      >
        <Image
          className="thumb"
          {...small(photo)}
          alt={photoAlt(photo, album, index, kn)}
          width={photo.width}
          height={photo.height}
          sizes="(max-width:600px) 82vw, (max-width:950px) 40vw, 25vw"
        />
        <Place photo={photo} kn={kn} />
        {captions?.[photo.url] && (
          <span className="homeMeetingCaption">{captions[photo.url]![kn ? 1 : 0]}</span>
        )}
      </button>
    ));

  return (
    <>
      <div className="mb-4 flex items-center gap-3 text-sm">
        {heading && <strong>{pick(album.title, kn)}</strong>}
        <span>
          {album.photos.length} {kn ? "ಚಿತ್ರಗಳು" : album.photos.length === 1 ? "photo" : "photos"}
        </span>
      </div>
      <div className="photoControls">
        <button aria-label={kn ? "ಹಿಂದಿನ ಚಿತ್ರ" : "Previous photo"} onClick={() => move(-1)}>
          <ChevronLeft size={18} />
        </button>
        <button aria-label={kn ? "ಮುಂದಿನ ಚಿತ್ರ" : "Next photo"} onClick={() => move(1)}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div
        ref={track}
        className="work-grid photoStrip"
        onTouchStart={() => {
          hold.current = Infinity;
        }}
        onTouchEnd={() => {
          hold.current = performance.now() + 1600;
        }}
        onTouchCancel={() => {
          hold.current = performance.now() + 1600;
        }}
        onWheel={() => {
          hold.current = performance.now() + 1200;
        }}
      >
        {thumbnails(false)}
        {!reduced && thumbnails(true)}
      </div>
      {view && (
        <Viewer
          view={{ ...view, post: album }}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={false}
        />
      )}
    </>
  );
}

/**
 * A scroll-snap track that moves on every three seconds while it is on screen. It waits while the
 * visitor touches it, points at it with a mouse or reads with the keyboard inside it.
 *
 * `keys` names the slides in order. When the list changes while the page is open, the slide that
 * was on show stays on show, if it is still there.
 */
function slideOffset(track: HTMLDivElement, index: number) {
  return (track.children[index] as HTMLElement | undefined)?.offsetLeft ?? 0;
}

function useSlideshow(count: number, paused = false, keys?: readonly string[]) {
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  const [reading, setReading] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [reduced, setReduced] = useState(true);
  const playing = seen && !held && !reading && !stopped && !reduced && !paused && count > 1;
  const signature = keys?.join("\n");
  const laidOut = useRef<string | undefined>(signature);

  // A new list (a fresh read of the site) keeps the slide on show, so a background refresh never
  // sends the visitor back to the first one.
  useLayoutEffect(() => {
    if (signature === undefined || signature === laidOut.current) return;
    const before = (laidOut.current ?? "").split("\n");
    const after = signature ? signature.split("\n") : [];
    laidOut.current = signature;
    // The slide on show has not moved (one further on left the list): leave the scroll alone, a
    // jump now would cut across a transition that is still running.
    if (after[current] === before[current]) return;
    const index = after.indexOf(before[current] ?? "");
    const target = index >= 0 ? index : Math.min(current, Math.max(after.length - 1, 0));
    const el = track.current;
    if (el) el.scrollLeft = slideOffset(el, target);
    setCurrent(target);
  }, [signature, current]);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const sync = () => {
      setReduced(motion.matches);
      setSeen(onScreen && !document.hidden);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry?.isIntersecting ?? false;
        sync();
      },
      { threshold: 0.4 },
    );
    if (frame.current) observer.observe(frame.current);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  function show(index: number) {
    const el = track.current;
    el?.scrollTo({ left: slideOffset(el, index), behavior: reduced ? "instant" : "smooth" });
  }

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const el = track.current;
      // Keyboard users keep the slide they are on. The slide after the last is a copy of the first.
      if (el && !frame.current?.querySelector(":focus-visible"))
        el.scrollTo({ left: slideOffset(el, current + 1), behavior: "smooth" });
    }, 3000);
    return () => clearTimeout(timer);
  }, [playing, current]);

  function onScroll() {
    const el = track.current;
    if (!el || !count) return;
    if (count > 1 && el.scrollLeft >= slideOffset(el, count) - 1) {
      el.scrollLeft = 0;
      setCurrent(0);
      return;
    }
    let nearest = 0;
    for (let index = 1; index < count; index++) {
      if (
        Math.abs(slideOffset(el, index) - el.scrollLeft) <
        Math.abs(slideOffset(el, nearest) - el.scrollLeft)
      )
        nearest = index;
    }
    setCurrent(nearest);
  }

  const step = (direction: number) => show((current + direction + count) % count);

  return {
    frame,
    track,
    current,
    reduced,
    stopped,
    toggle: () => setStopped(!stopped),
    step,
    trackEvents: {
      onScroll,
      onTouchStart: () => setHeld(true),
      onTouchEnd: () => setHeld(false),
      onTouchCancel: () => setHeld(false),
    },
    /** For the frame around the track: reading waits for the visitor, and arrow keys move on. */
    frameEvents: {
      onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && setReading(true),
      onPointerLeave: (event: PointerEvent) => event.pointerType === "mouse" && setReading(false),
      // Only keyboard focus counts: a tap on a photograph also focuses it.
      onFocus: (event: FocusEvent) => event.target.matches(":focus-visible") && setReading(true),
      onBlur: () => setReading(false),
      onKeyDown: (event: KeyboardEvent) => {
        const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!direction || paused || count < 2 || event.altKey || event.ctrlKey || event.metaKey)
          return;
        event.preventDefault();
        step(direction);
      },
    },
  };
}

/** Progress line, previous, pause and next. */
function SlideControls({
  count,
  current,
  reduced,
  stopped,
  toggle,
  step,
  previous,
  next,
  kn,
}: {
  count: number;
  current: number;
  reduced: boolean;
  stopped: boolean;
  toggle: () => void;
  step: (direction: number) => void;
  previous: string;
  next: string;
  kn: boolean;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  return (
    <div className="showcaseControls">
      <span className="showcaseProgress" aria-hidden>
        <i style={{ width: `${100 / count}%`, transform: `translateX(${current * 100}%)` }} />
      </span>
      <button aria-label={previous} onClick={() => step(-1)}>
        <ChevronLeft size={18} />
      </button>
      {!reduced && (
        <button
          aria-label={
            stopped ? t("Play slideshow", "ಚಿತ್ರಸರಣಿ ಆರಂಭಿಸಿ") : t("Pause slideshow", "ಚಿತ್ರಸರಣಿ ನಿಲ್ಲಿಸಿ")
          }
          onClick={toggle}
        >
          {stopped ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
      <button aria-label={next} onClick={() => step(1)}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

/** Date or status, place, name, a short description and the link of an event, under its slide. */
function EventInfo({ event, kn }: { event: SiteEvent; kn: boolean }) {
  const date = formatEventDate(event.eventDate, kn);
  const place = pick(event.location, kn);
  const title = pick(event.title, kn);
  return (
    <>
      <div className="eventMeta">
        {event.status && <span className="eventStatus">{pick(event.status, kn)}</span>}
        {/* A project shows its status here; its start date is on its card and its own page. */}
        {date && !event.status && (
          <span>
            <CalendarDays size={15} aria-hidden />
            <time dateTime={event.eventDate ?? undefined}>{date}</time>
          </span>
        )}
        {place && (
          <span>
            <MapPin size={15} aria-hidden />
            {place}
          </span>
        )}
      </div>
      <strong className="eventTitle">{title}</strong>
      <div className="eventSummary">{pick(event.summary, kn)}</div>
      {/* Not fetched ahead: a slide changes every three seconds, a page is read only when asked for. */}
      <SiteLink
        className="eventMore"
        href={eventHref(event, kn)}
        prefetch={false}
        onClick={rememberOrigin}
      >
        {event.status
          ? kn
            ? "ಯೋಜನೆಯನ್ನು ನೋಡಿ"
            : "View project"
          : kn
            ? "ವಿವರಗಳನ್ನು ನೋಡಿ"
            : "View details"}{" "}
        <ArrowRight size={16} aria-hidden />
        <span className="sr-only">: {title}</span>
      </SiteLink>
    </>
  );
}

/** Featured entries show their details alongside the cover and its photo viewer. */
export function FeaturedEntries({ events, kn }: { events: SiteEvent[]; kn: boolean }) {
  const [view, setView] = useState<View>();
  if (!events.length) return null;
  return (
    <>
      <div className="homeFeatured">
        {events.map((event) => (
          <article key={event.id}>
            {event.cover && (
              <button onClick={() => setView({ post: coverPost(event), index: 0 })}>
                <Image
                  {...small(event.cover)}
                  alt={pick(event.cover.alt, kn) || pick(event.title, kn)}
                  width={event.cover.width}
                  height={event.cover.height}
                  sizes="(max-width: 640px) 92vw, 330px"
                />
              </button>
            )}
            <div className="homeFeaturedCopy">
              <EventInfo event={event} kn={kn} />
            </div>
          </article>
        ))}
      </div>
      {view && (
        <Viewer
          view={view}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview={false}
        />
      )}
    </>
  );
}

/**
 * A home page section's photographs and events as one framed slideshow: one slide at a time,
 * moved every three seconds. Native scroll snapping handles both the controls and swiping.
 */
export function Showcase({
  albums,
  untitled,
  title,
  titleId,
  href,
  kn,
  about,
  more,
  look,
  empty,
  captions,
  events = [],
}: {
  albums: SitePost[];
  /** Bundled albums, whose own name is not shown. */
  untitled: Set<string>;
  title: string;
  titleId: string;
  href: string;
  kn: boolean;
  /** Short description under the photographs. */
  about: string;
  /** Label of the link to the section page. */
  more: string;
  /** "night": dark frame, used for public events. "plan": plan sheet, used for projects. */
  look?: "night" | "plan";
  /** Shown in place of the photographs while there are none. */
  empty?: string;
  /** Captions for bundled photographs, by address: English, Kannada. */
  captions?: Record<string, [string, string]>;
  /** Entries the office published: the latest featured ones are the first slides. */
  events?: SiteEvent[];
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [view, setView] = useState<View>();
  // A photograph that cannot be loaded leaves the slideshow, so no frame stays empty.
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const slides = slideItems(events, albums).filter((slide) => !broken.has(slide.key));
  const count = slides.length;
  const widest = Math.max(1, ...slides.map(({ photo }) => photo.width / photo.height));
  const { frame, track, current, reduced, stopped, toggle, step, trackEvents, frameEvents } =
    useSlideshow(
      count,
      !!view,
      slides.map((slide) => slide.key),
    );
  const onShow = slides[current];
  const event = onShow?.kind === "event" ? onShow.event : undefined;
  // With events, text under the photographs follows the slide. The text of an event stays in place,
  // hidden, while a bundled photograph is on show, so the section keeps its height.
  const placeholder = slides.find((slide) => slide.kind === "event")?.event;
  const live = events.length > 0;

  return (
    <div
      ref={frame}
      className={`showcase${look ? ` ${look}` : ""}${live ? " live" : ""}`}
      role="region"
      aria-roledescription={t("carousel", "ಚಿತ್ರಸರಣಿ")}
      aria-label={title}
      {...frameEvents}
    >
      <h2 id={titleId}>{title}</h2>
      {count === 0 && <p className="projectEmpty">{empty}</p>}
      <div
        ref={track}
        className="showcaseTrack"
        style={{ "--widest-photo": widest } as React.CSSProperties}
        {...trackEvents}
      >
        {[...slides, ...slides.slice(0, count > 1 ? 1 : 0)].map((slide, position) => {
          const copy = position === count;
          const ratio = slide.photo.width / slide.photo.height;
          const style = { width: `min(100%, calc(var(--showcase-height) * ${ratio}))` };
          if (slide.kind === "event") {
            const alt = pick(slide.photo.alt, kn) || pick(slide.event.title, kn);
            return (
              <button
                key={(copy ? "copy:" : "") + slide.key}
                className="slide"
                style={style}
                aria-hidden={copy || undefined}
                tabIndex={position === current ? 0 : -1}
                onClick={() => setView({ post: coverPost(slide.event), index: 0 })}
              >
                <Image
                  src={slide.photo.url}
                  alt={alt}
                  fill
                  sizes="(max-width: 740px) 92vw, (max-width: 1300px) 55vw, 690px"
                  loading={position === 0 ? "eager" : "lazy"}
                  onError={() => setBroken((old) => new Set(old).add(slide.key))}
                />
              </button>
            );
          }
          const { album, photo, index } = slide;
          const bundledName = t(...(captions?.[photo.url] ?? ["", ""]));
          const name =
            pick(photo.alt, kn) || (untitled.has(album.id) ? bundledName : pick(album.title, kn));
          const place = pick(photo.location, kn);
          return (
            <button
              key={(copy ? "copy:" : "") + photo.url}
              className="slide"
              style={style}
              aria-hidden={copy || undefined}
              tabIndex={position === current ? 0 : -1}
              onClick={() => setView({ post: album, index })}
            >
              <Image
                src={photo.url}
                alt={photoAlt(photo, album, index, kn)}
                fill
                sizes="(max-width: 740px) 92vw, (max-width: 1300px) 55vw, 690px"
                loading={position === 0 ? "eager" : "lazy"}
              />
              {(name || place) && (
                <span className="slideCaption">
                  {name && <strong>{name}</strong>}
                  <Place photo={photo} kn={kn} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {count > 1 && (
        <SlideControls
          {...{ count, current, reduced, stopped, toggle, step, kn }}
          previous={t("Previous photo", "ಹಿಂದಿನ ಚಿತ್ರ")}
          next={t("Next photo", "ಮುಂದಿನ ಚಿತ್ರ")}
        />
      )}
      {placeholder ? (
        <div className="slideInfo">
          <div className="eventInfo" data-off={event ? undefined : ""}>
            <EventInfo event={event ?? placeholder} kn={kn} />
          </div>
          <p data-off={event ? "" : undefined}>{about}</p>
        </div>
      ) : (
        <p>{about}</p>
      )}
      <SiteLink className="link" href={href}>
        {more} <ArrowRight size={16} />
      </SiteLink>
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

/** Published posts with photographs, one album each. */
export function Gallery({ posts, kn }: { posts: SitePost[]; kn: boolean }) {
  const [category, setCategory] = useState(0);
  const [limit, setLimit] = useState(12);
  const [view, setView] = useState<View>();
  const t = (en: string, knText: string) => (kn ? knText : en);
  const albums = posts.filter(
    (post) =>
      post.photos.length > 0 &&
      (category ? post.page === category : categoryName(post.page, kn) !== ""),
  );

  return (
    <>
      <div className="albumFilters">
        {FILTERS.map(([id]) => (
          <button
            key={id}
            aria-pressed={category === id}
            className={category === id ? "btn" : "btn outlineBtn"}
            onClick={() => {
              setCategory(id);
              setLimit(12);
            }}
          >
            {categoryName(id, kn)}
          </button>
        ))}
      </div>
      {albums.length === 0 && (
        <p className="empty">
          <Images />
          {t("No published entries match this selection.", "ಈ ಆಯ್ಕೆಗೆ ಯಾವುದೇ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳಿಲ್ಲ.")}
        </p>
      )}
      <div className="cards">
        {albums.slice(0, limit).map((post) => (
          <article key={post.id} className="box">
            <button className="block w-full" onClick={() => setView({ post, index: -1 })}>
              <Image
                className="cover"
                {...small(post.photos[0]!)}
                alt={photoAlt(post.photos[0]!, post, 0, kn)}
                width={post.photos[0]!.width}
                height={post.photos[0]!.height}
                sizes="(max-width:700px) 92vw, 420px"
              />
            </button>
            <small>{categoryName(post.page, kn)}</small>
            <h3>{pick(post.title, kn)}</h3>
            <p>{pick(post.description, kn).replaceAll("**", "").slice(0, 145)}</p>
            <button className="link" onClick={() => setView({ post, index: -1 })}>
              {t("View album", "ಚಿತ್ರಸಂಪುಟ ನೋಡಿ")} ({post.photos.length}) <ArrowRight />
            </button>
          </article>
        ))}
      </div>
      {albums.length > limit && (
        <button className="btn mt-6" onClick={() => setLimit(limit + 12)}>
          {t("Load more", "ಇನ್ನಷ್ಟು")}
        </button>
      )}
      {view && (
        <Viewer
          view={{ ...view, post: posts.find((post) => post.id === view.post.id) ?? view.post }}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview
        />
      )}
    </>
  );
}
