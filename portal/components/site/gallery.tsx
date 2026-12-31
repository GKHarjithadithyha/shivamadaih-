"use client";

import Image from "next/image";
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type TouchEvent,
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
import { PAGE, SITE_PATHS } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";

import { SliderControls, ViewAll } from "./controls";
import { rememberOrigin } from "./event-origin";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Close,
  MapPin,
  Photos,
  ZoomIn,
} from "./icons";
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

const allPhotos = (post: SitePost) => [...post.photos, ...(post.morePhotos ?? [])];

/** "55 photos", with the number set apart for display. */
export function PhotoCount({ count, kn }: { count: number; kn: boolean }) {
  return (
    <span className="photoCount">
      <b>{count}</b> {kn ? "ಚಿತ್ರಗಳು" : count === 1 ? "photo" : "photos"}
    </span>
  );
}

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

interface MosaicRow {
  start: number;
  count: number;
  /** One large photograph beside two stacked ones, on this side. */
  lead?: "left" | "right";
  /** Share of the row left empty, so a short last row does not stretch. */
  fill: number;
}

/**
 * Rows for wide screens, from the proportions (width / height) of the photographs in their order:
 * a large one beside a stacked pair, then a quieter row, and so on. Where the next three do not suit
 * a pair, a row of a few tall tiles takes its place.
 */
export function planRows(ratios: readonly number[]): MosaicRow[] {
  const rows: MosaicRow[] = [];
  const between = (value: number | undefined, min: number, max: number) =>
    value !== undefined && value >= min && value <= max;
  let side: "left" | "right" = "left";
  for (let start = 0; start < ratios.length;) {
    const feature = rows.length % 2 === 0;
    const [a, b, c] = ratios.slice(start, start + 3);
    const [large, ...pair] = side === "left" ? [a, b, c] : [c, a, b];
    if (feature && between(large, 1.2, 1.8) && pair.every((ratio) => between(ratio, 1, 1.8))) {
      rows.push({ start, count: 3, lead: side, fill: 0 });
      side = side === "left" ? "right" : "left";
      start += 3;
      continue;
    }
    const target = feature ? 2.9 : 4.1;
    let sum = ratios[start]!;
    let count = 1;
    for (; start + count < ratios.length; count++) {
      const next = ratios[start + count]!;
      if (sum + next / 2 > target) break;
      sum += next;
    }
    const previous = rows.at(-1);
    if (count === 1 && start + 1 === ratios.length && previous && !previous.lead) {
      // A single photograph left over joins the row above.
      previous.count += 1;
    } else {
      rows.push({ start, count, fill: sum < target * 0.5 ? target - sum : 0 });
    }
    start += count;
  }
  return rows;
}

/**
 * Photographs in their own proportions and in the office's order. Wide screens follow `planRows`;
 * phones, and `even` on every screen, get rows of about the same height.
 */
export function Mosaic({
  post,
  kn,
  onOpen,
  limit,
  even = false,
  ref,
}: {
  post: SitePost;
  kn: boolean;
  onOpen: (index: number) => void;
  limit?: number;
  even?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  const photos = post.photos.slice(0, limit);
  // A very tall photograph is trimmed to 2:3, or its tile would be too thin to tap.
  const ratios = photos.map((photo) => Math.max(2 / 3, photo.width / photo.height));
  const ratio = (value: number) => ({ "--ratio": value }) as CSSProperties;

  const tile = (index: number, large = false) => {
    const photo = photos[index]!;
    // The ready-made small copy is too small for a large tile, and too short for a panorama.
    const full = large || photo.width > 2 * photo.height;
    return (
      <button
        key={photo.url}
        className="placeTile"
        style={ratio(ratios[index]!)}
        onClick={() => onOpen(index)}
      >
        <Image
          {...(full ? { src: photo.url } : small(photo))}
          alt={photoAlt(photo, post, index, kn)}
          width={photo.width}
          height={photo.height}
          sizes={full ? "(max-width:700px) 92vw, 860px" : "(max-width:700px) 60vw, 440px"}
        />
        <Place photo={photo} kn={kn} />
      </button>
    );
  };

  const row = ({ start, count, lead, fill }: MosaicRow) => {
    const indexes = Array.from({ length: count }, (_, i) => start + i);
    if (!lead) {
      const sum = indexes.reduce((total, index) => total + ratios[index]!, fill);
      return (
        <div key={start} className="mosaicRow">
          {indexes.map((index) => tile(index, ratios[index]! / sum > 0.38))}
          {fill > 0 && <span className="mosaicFill" style={ratio(fill)} />}
        </div>
      );
    }
    const large = lead === "left" ? start : start + 2;
    const pair = indexes.filter((index) => index !== large);
    const stack = (
      <div
        key="pair"
        className="mosaicStack"
        style={ratio(1 / pair.reduce((total, index) => total + 1 / ratios[index]!, 0))}
      >
        {pair.map((index) => tile(index))}
      </div>
    );
    return (
      <div key={start} className="mosaicRow">
        {lead === "left" ? [tile(large, true), stack] : [stack, tile(large, true)]}
      </div>
    );
  };

  return (
    <div ref={ref} className="editorialGrid">
      {even ? photos.map((_, index) => tile(index)) : planRows(ratios).map(row)}
    </div>
  );
}

/** Full-screen photographs with arrow keys, swipe/** Full-screen photographs with arrow keys, swipe and zoom. */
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
  const photos = allPhotos(post);
  const photo = photos[index];
  const count = photos.length;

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
          <Close />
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
        <Mosaic even post={{ ...post, photos }} kn={kn} onOpen={show} />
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
  captions,
  albumLink = preview,
}: {
  post: SitePost;
  kn: boolean;
  heading?: boolean;
  preview?: boolean;
  preferredPhotos?: readonly string[];
  /** Words for a preview tile, by address: English, Kannada. The album's name without them. */
  captions?: Record<string, [string, string]>;
  /** The link under a preview that opens the whole album; its photographs open it either way. */
  albumLink?: boolean;
}) {
  const [view, setView] = useState<View>();
  const total = allPhotos(post).length;
  const count = `${total} ${kn ? "ಚಿತ್ರಗಳು" : total === 1 ? "photo" : "photos"}`;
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
                    ? "(max-width:480px) 92vw, (max-width:1960px) 57vw, 1070px"
                    : "(max-width:480px) 45vw, (max-width:1960px) 36vw, 690px"
                  : "(max-width:600px) 48vw, (max-width:950px) 32vw, 20vw"
              }
            />
            <Place photo={photo} kn={kn} />
            {preview && !pick(photo.location, kn) && (
              <span className="homeTileCaption" aria-hidden={!captions?.[photo.url]}>
                {captions?.[photo.url]?.[kn ? 1 : 0] ?? pick(post.title, kn)}
              </span>
            )}
          </button>
        ))}
      </div>
      {albumLink && (
        <ViewAll onClick={() => setView({ post, index: -1 })}>
          {kn ? "ಚಿತ್ರಸಂಪುಟ ನೋಡಿ" : "View album"} ({count})
        </ViewAll>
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
  more,
}: {
  album: SitePost;
  kn: boolean;
  heading?: boolean;
  captions?: Record<string, [string, string]>;
  /** Link to the section page, on the same line as the arrows. */
  more?: ReactNode;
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
        <PhotoCount count={allPhotos(album).length} kn={kn} />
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
      <div className="stripFoot">
        {more}
        <SliderControls step={move} kn={kn} />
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

/** Photographs repeated before the first and after the last, so both edges of the ribbon are filled. */
const RIBBON_SPARE = 3;
/** Pixels a second. */
const RIBBON_SPEED = 28;

/**
 * A ribbon of photographs that drifts to the left without an end while it is on screen, with one of
 * them near the middle as the one on show. It slows to a stop while the visitor touches it, points
 * at it with a mouse or reads with the keyboard in the section. `--pitch` (home.css) is the distance
 * from one photograph to the next.
 *
 * `keys` names the slides in order. When the list changes while the page is open, the slide that
 * was on show stays on show, if it is still there.
 */
function useRibbon(paused: boolean, keys: readonly string[]) {
  const count = keys.length;
  const signature = keys.join("\n");
  const frame = useRef<HTMLDivElement>(null);
  const ribbon = useRef<HTMLDivElement>(null);
  /** Where the ribbon is, its speed and where a step takes it, all counted in photographs. */
  const place = useRef({ at: 0, speed: 0, goal: null as number | null, drift: false });
  const shown = useRef(keys[0]);
  const touch = useRef({ x: 0, y: 0 });
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  const [pointed, setPointed] = useState(false);
  const [reading, setReading] = useState(false);
  const [reduced, setReduced] = useState(true);
  const moving = seen && !reduced && count > 1;
  const drifting = moving && !held && !pointed && !reading && !paused;

  function draw() {
    if (ribbon.current)
      ribbon.current.style.transform = `translateX(calc(${-place.current.at} * var(--pitch)))`;
  }

  useLayoutEffect(() => {
    const index = Math.max(signature.split("\n").indexOf(shown.current ?? ""), 0);
    Object.assign(place.current, { at: index, goal: null });
    draw();
    setCurrent(index);
  }, [signature]);

  useEffect(() => {
    shown.current = signature.split("\n")[current];
  }, [signature, current]);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const sync = () => {
      setReduced(preference.matches);
      setSeen(onScreen && !document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? false;
      sync();
    });
    if (frame.current) observer.observe(frame.current);
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    place.current.drift = drifting;
  }, [drifting]);

  useEffect(() => {
    if (!moving) return;
    let request = 0;
    let last = performance.now();
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      const seconds = Math.min(Math.max(now - last, 0), 50) / 1000;
      last = now;
      const to = place.current;
      const [first, second] = (ribbon.current?.children ?? []) as unknown as HTMLElement[];
      const pitch = first && second ? second.offsetLeft - first.offsetLeft : 0;
      if (!pitch) return;
      if (to.goal !== null) {
        // A spring without overshoot: it takes over whatever speed the ribbon has.
        to.speed += (36 * (to.goal - to.at) - 12 * to.speed) * seconds;
      } else {
        const speed = to.drift ? RIBBON_SPEED / pitch : 0;
        to.speed += (speed - to.speed) * (1 - Math.exp(-4 * seconds));
        if (!to.drift && Math.abs(to.speed) * pitch < 0.5) to.speed = 0;
      }
      to.at += to.speed * seconds;
      if (to.goal !== null && Math.abs(to.goal - to.at) < 0.001) {
        to.at = to.goal;
        to.goal = null;
      }
      const round = to.at < 0 ? count : to.at >= count ? -count : 0;
      to.at += round;
      if (to.goal !== null) to.goal += round;
      draw();
      setCurrent(Math.round(to.at) % count);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [moving, count]);

  /** Moves smoothly to the photograph `direction` away, or brings the one on show into place with 0. */
  function step(direction: number) {
    if (count < 2) return;
    const to = place.current;
    to.goal = (to.goal ?? Math.round(to.at)) + direction;
    if (!reduced) return;
    to.at = (to.goal + count) % count;
    to.goal = null;
    draw();
    setCurrent(to.at);
  }

  return {
    frame,
    ribbon,
    current,
    drifting,
    reduced,
    step,
    /** Swiping sideways moves the ribbon; swiping up and down still scrolls the page. */
    ribbonEvents: {
      onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && setPointed(true),
      onPointerLeave: () => setPointed(false),
      onTouchStart: (event: TouchEvent) => {
        const point = event.touches[0]!;
        touch.current = { x: point.clientX, y: point.clientY };
        setHeld(true);
      },
      onTouchEnd: (event: TouchEvent) => {
        const point = event.changedTouches[0]!;
        const x = point.clientX - touch.current.x;
        setHeld(false);
        if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(point.clientY - touch.current.y))
          step(x < 0 ? 1 : -1);
      },
      onTouchCancel: () => setHeld(false),
    },
    /** For the whole section: reading with the keyboard waits, and arrow keys move on. */
    frameEvents: {
      // Only keyboard focus counts: a tap on a photograph also focuses it.
      onFocus: (event: FocusEvent) => {
        if (!event.target.matches(":focus-visible")) return;
        setReading(true);
        if (event.target.matches(".slide")) step(0);
      },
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

/** Keeps a photograph that comes forward (home.css) inside the ribbon, also when it is at an edge. */
function keepInside(event: PointerEvent<HTMLButtonElement>) {
  const slide = event.currentTarget;
  const edge = slide.parentElement!.parentElement!.getBoundingClientRect();
  const box = slide.getBoundingClientRect();
  const room = box.width * 0.095 + 14;
  const nudge =
    Math.max(edge.left + room - box.left, 0) + Math.min(edge.right - room - box.right, 0);
  slide.style.setProperty("--nudge", `${nudge}px`);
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
            <Calendar size={15} aria-hidden />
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
      {/* Not fetched ahead: a slide changes every few seconds, a page is read only when asked for. */}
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
 * A home page section's photographs and events as one ribbon of equal frames that drifts slowly
 * sideways.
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
  const track = useRef<HTMLDivElement>(null);
  const { frame, ribbon, current, drifting, reduced, step, ribbonEvents, frameEvents } = useRibbon(
    !!view,
    slides.map((slide) => slide.key),
  );
  const ribbonOrder =
    count > 1
      ? Array.from(
          { length: count + 2 * RIBBON_SPARE },
          (_, position) => (position - RIBBON_SPARE + RIBBON_SPARE * count) % count,
        )
      : slides.map((_, index) => index);
  const onShow = slides[current];
  const event = onShow?.kind === "event" ? onShow.event : undefined;
  // With events, text under the photographs follows the slide. The text of an event stays in place,
  // hidden, while a bundled photograph is on show, so the section keeps its height.
  const placeholder = slides.find((slide) => slide.kind === "event")?.event;
  const live = events.length > 0;
  const info = useRef<HTMLDivElement>(null);
  const eventId = event?.id;

  // Once, as the section is first scrolled to: the ribbon is uncovered from the bottom. The paused
  // animation is what hides it, so without scripts it is simply there.
  useEffect(() => {
    const root = frame.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (root.getBoundingClientRect().top < innerHeight) return;
    const reveal = track.current?.animate(
      { clipPath: ["inset(100% 0 0)", "inset(0)"] },
      { duration: 1000, easing: "cubic-bezier(0.22, 0.7, 0.2, 1)", fill: "backwards" },
    );
    reveal?.pause();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        reveal?.play();
      },
      { threshold: 0.3 },
    );
    observer.observe(root);
    return () => {
      observer.disconnect();
      reveal?.cancel();
    };
  }, [frame]);

  // The text under the photographs fades in with the slide it belongs to.
  useEffect(() => {
    if (!reduced) info.current?.animate({ opacity: [0, 1] }, { duration: 450, easing: "ease-out" });
  }, [eventId, reduced]);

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
      <div ref={track} className="showcaseTrack" {...ribbonEvents}>
        <div ref={ribbon} className="ribbon" data-drifting={drifting || undefined}>
          {ribbonOrder.map((index, position) => {
            const slide = slides[index]!;
            const copy = count > 1 && (position < RIBBON_SPARE || position >= RIBBON_SPARE + count);
            // The frames are 4:3; a wider photograph is cropped, so it is needed larger.
            const key = copy ? `copy ${position}` : slide.key;
            const wide = Math.max(1, slide.photo.width / slide.photo.height / (4 / 3));
            const common = {
              className: "slide",
              // A copy floats like its original, so the ribbon looks the same where it starts over.
              style: { "--phase": index } as CSSProperties,
              "aria-hidden": copy || undefined,
              tabIndex: !copy && index === current ? 0 : -1,
              onPointerEnter: keepInside,
            };
            const sizes = `(max-width: 840px) ${Math.round(215 * wide)}px, ${Math.round(440 * wide)}px`;
            if (slide.kind === "event") {
              const alt = pick(slide.photo.alt, kn) || pick(slide.event.title, kn);
              return (
                <button
                  key={key}
                  {...common}
                  onClick={() => setView({ post: coverPost(slide.event), index: 0 })}
                >
                  <span className="ribbonFrame">
                    <Image
                      src={slide.photo.url}
                      alt={alt}
                      fill
                      sizes={sizes}
                      onError={() => setBroken((old) => new Set(old).add(slide.key))}
                    />
                  </span>
                </button>
              );
            }
            const { album, photo } = slide;
            const bundledName = t(...(captions?.[photo.url] ?? ["", ""]));
            const name =
              pick(photo.alt, kn) || (untitled.has(album.id) ? bundledName : pick(album.title, kn));
            const place = pick(photo.location, kn);
            return (
              <button
                key={key}
                {...common}
                onClick={() => setView({ post: album, index: slide.index })}
              >
                <span className="ribbonFrame">
                  <Image
                    src={photo.url}
                    alt={photoAlt(photo, album, slide.index, kn)}
                    fill
                    sizes={sizes}
                  />
                  {(name || place) && (
                    <span className="slideCaption">
                      {name && <strong>{name}</strong>}
                      <Place photo={photo} kn={kn} />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {count > 1 && <SliderControls step={step} kn={kn} />}
      {placeholder ? (
        <div ref={info} className="slideInfo">
          <div className="eventInfo" data-off={event ? undefined : ""}>
            <EventInfo event={event ?? placeholder} kn={kn} />
          </div>
          <p data-off={event ? "" : undefined}>{about}</p>
        </div>
      ) : (
        <p>{about}</p>
      )}
      <ViewAll href={href}>{more}</ViewAll>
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

/**
 * An album as one cover, with what the office recorded about it. The whole card opens it. Up to
 * three of its photographs share the cover, set out by category.
 */
export function AlbumCard({
  post,
  kn,
  onOpen,
}: {
  post: SitePost;
  kn: boolean;
  onOpen: () => void;
}) {
  const cover = post.photos.find((photo) => photo.url === post.coverUrl) ?? post.photos[0]!;
  const frames = [cover, ...post.photos.filter((photo) => photo !== cover).slice(0, 2)];
  const date = formatEventDate(post.eventDate ?? null, kn);
  const place = post.location && pick(post.location, kn);
  const about = pick(post.description, kn).replaceAll("**", "").slice(0, 145);
  return (
    <article className="albumCard" data-category={SITE_PATHS[post.page]}>
      <button
        className="albumCover"
        aria-label={`${kn ? "ಚಿತ್ರಸಂಪುಟ ನೋಡಿ" : "View album"}: ${pick(post.title, kn)}`}
        onClick={onOpen}
      >
        <span className="albumFrames" data-photos={frames.length}>
          {frames.map((photo, index) => (
            <span key={photo.url}>
              <Image
                {...(index ? small(photo) : { src: photo.url })}
                alt=""
                fill
                sizes={index ? "(max-width:700px) 45vw, 400px" : "(max-width:700px) 80vw, 700px"}
              />
            </span>
          ))}
        </span>
      </button>
      {/* A bundled album is named after its category. */}
      {post.title.en !== categoryName(post.page, false) && (
        <small>{categoryName(post.page, kn)}</small>
      )}
      <h3>
        <span>{pick(post.title, kn)}</span>
      </h3>
      {(date || place) && (
        <p className="albumFacts">
          {date && (
            <span>
              <Calendar size={15} aria-hidden />
              <time dateTime={post.eventDate ?? undefined}>{date}</time>
            </span>
          )}
          {place && (
            <span>
              <MapPin size={15} aria-hidden />
              {place}
            </span>
          )}
        </p>
      )}
      {about && <p>{about}</p>}
    </article>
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
      <div className="albumFilters galleryFilters">
        {FILTERS.map(([id]) => (
          <button
            key={id}
            data-category={id ? SITE_PATHS[id] : undefined}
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
          <Photos />
          {t("No published entries match this selection.", "ಈ ಆಯ್ಕೆಗೆ ಯಾವುದೇ ಪ್ರಕಟಿತ ದಾಖಲೆಗಳಿಲ್ಲ.")}
        </p>
      )}
      <div className="albumGrid">
        {albums.slice(0, limit).map((post) => (
          <AlbumCard
            key={post.id}
            post={post}
            kn={kn}
            onOpen={() => setView({ post, index: -1 })}
          />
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
