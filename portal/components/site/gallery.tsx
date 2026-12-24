"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Images, X, ZoomIn } from "lucide-react";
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

const photoAlt = (photo: SitePhoto, post: SitePost, index: number, kn: boolean) =>
  pick(photo.alt, kn) || `${pick(post.title, kn)} ${index + 1}`;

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
            <button key={item.url} onClick={() => show(i)}>
              <Image
                src={item.url}
                alt={photoAlt(item, post, i, kn)}
                width={item.width}
                height={item.height}
                sizes="(max-width:700px) 48vw, 300px"
              />
            </button>
          ))}
        </div>
      )}
    </dialog>
  );
}

/** Every photograph of one post, opened from its detail view. */
export function PhotoGrid({ post, kn }: { post: SitePost; kn: boolean }) {
  const [view, setView] = useState<View>();
  return (
    <>
      <div className="mb-4 flex items-center gap-3 text-sm">
        {post.photos.length} {kn ? "ಚಿತ್ರಗಳು" : post.photos.length === 1 ? "photo" : "photos"}
      </div>
      <div className="work-grid">
        {post.photos.map((photo, index) => (
          <button key={photo.url} onClick={() => setView({ post, index })}>
            <Image
              className="thumb"
              src={photo.url}
              alt={photoAlt(photo, post, index, kn)}
              width={photo.width}
              height={photo.height}
              sizes="(max-width:600px) 48vw, (max-width:950px) 32vw, 20vw"
            />
          </button>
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
                src={post.photos[0]!.url}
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
          view={view}
          kn={kn}
          onView={setView}
          onClose={() => setView(undefined)}
          hasOverview
        />
      )}
    </>
  );
}
