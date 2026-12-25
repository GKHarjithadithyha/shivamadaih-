"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Images, MapPin, X, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { PAGE } from "@/modules/site/pages";
import { pick, type SitePhoto, type SitePost } from "@/modules/site/types";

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
const small = (photo: SitePhoto) => ({ src: photo.thumb ?? photo.url, unoptimized: !!photo.thumb });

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
function Viewer({
  view,
  kn,
  onView,
  onClose,
  hasOverview,
}: {
  view: View;
  kn: boolean;
  onView: (view: View) => void;
  onClose: () => void;
  hasOverview: boolean;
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
          {pick(post.title, kn)} {photo && `${index + 1} / ${count}`}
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
              if (!start || !end || zoom || count < 2) return;
              const dx = start.x - end.clientX;
              const dy = start.y - end.clientY;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(Math.sign(dx));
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
}: {
  post: SitePost;
  kn: boolean;
  heading?: boolean;
}) {
  const [view, setView] = useState<View>();
  return (
    <>
      <div className="mb-4 flex items-center gap-3 text-sm">
        {heading && <strong>{pick(post.title, kn)}</strong>}
        {post.photos.length} {kn ? "ಚಿತ್ರಗಳು" : post.photos.length === 1 ? "photo" : "photos"}
      </div>
      <div className="work-grid">
        {post.photos.map((photo, index) => (
          <button key={photo.url} onClick={() => setView({ post, index })}>
            <Image
              className="thumb"
              {...small(photo)}
              alt={photoAlt(photo, post, index, kn)}
              width={photo.width}
              height={photo.height}
              sizes="(max-width:600px) 48vw, (max-width:950px) 32vw, 20vw"
            />
            <Place photo={photo} kn={kn} />
          </button>
        ))}
      </div>
      {view && (
        <Viewer
          view={{ ...view, post }}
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
 * One album as a strip that drifts sideways on its own. It pauses while the visitor hovers,
 * touches or focuses it, and stays still for reduced motion.
 */
export function PhotoStrip({
  album,
  kn,
  heading = true,
}: {
  album: SitePost;
  kn: boolean;
  heading?: boolean;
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
