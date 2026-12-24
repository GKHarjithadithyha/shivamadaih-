"use client";

import Image from "next/image";
import { useId, useRef, useState, type Dispatch, type SetStateAction } from "react";

import { ACCEPTED_IMAGES, uploadPhoto } from "./upload";

export interface Photo {
  key: string;
  /** Null until the upload has finished. */
  mediaId: string | null;
  name: string;
  url: string;
  file?: File;
  progress?: number;
  error?: string;
}

export function PhotoManager({
  photos,
  setPhotos,
  coverId,
  setCoverId,
}: {
  photos: Photo[];
  setPhotos: Dispatch<SetStateAction<Photo[]>>;
  coverId: string | null;
  setCoverId: (id: string | null) => void;
}) {
  const inputId = useId();
  const [dropping, setDropping] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const queue = useRef<Promise<void>>(Promise.resolve());

  const patch = (key: string, change: Partial<Photo>) =>
    setPhotos((list) => list.map((photo) => (photo.key === key ? { ...photo, ...change } : photo)));

  function start(key: string, file: File) {
    patch(key, { progress: 0, error: undefined });
    // One at a time, which is kinder to slow mobile connections.
    queue.current = queue.current.then(async () => {
      try {
        const media = await uploadPhoto(
          "/api/v1/admin/media",
          file,
          (progress) => patch(key, { progress }),
          "public-portfolio",
        );
        patch(key, { mediaId: media.id, progress: undefined, file: undefined });
      } catch (error) {
        patch(key, { progress: undefined, error: (error as Error).message });
      }
    });
  }

  const toPhoto = (file: File): Photo & { file: File } => ({
    key: crypto.randomUUID(),
    mediaId: null,
    name: file.name,
    url: URL.createObjectURL(file),
    file,
  });

  function add(files: FileList | File[]) {
    const added = Array.from(files, toPhoto);
    setPhotos((list) => [...list, ...added]);
    for (const photo of added) start(photo.key, photo.file);
  }

  function replace(old: Photo, file: File) {
    const photo = toPhoto(file);
    if (old.mediaId === coverId) setCoverId(null);
    setPhotos((list) => list.map((item) => (item.key === old.key ? photo : item)));
    start(photo.key, photo.file);
  }

  function move(key: string, target: number) {
    setPhotos((list) => {
      const from = list.findIndex((photo) => photo.key === key);
      if (from < 0 || target < 0 || target >= list.length) return list;
      const next = [...list];
      const [photo] = next.splice(from, 1);
      next.splice(target, 0, photo!);
      return next;
    });
    setAnnouncement(`Moved to position ${target + 1}.`);
  }

  return (
    <div>
      <div
        className="dropzone"
        data-active={dropping}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDropping(false);
          add(event.dataTransfer.files);
        }}
      >
        <label htmlFor={inputId} className="button button-secondary">
          Add photographs
        </label>
        <input
          id={inputId}
          className="visually-hidden"
          type="file"
          accept={ACCEPTED_IMAGES}
          multiple
          onChange={(event) => {
            add(event.target.files ?? []);
            event.target.value = "";
          }}
        />
        <p className="hint">Or drop them here. JPEG, PNG or WebP, up to 10 MB each.</p>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
      <ol className="photos">
        {photos.map((photo, index) => {
          const isCover = photo.mediaId !== null && photo.mediaId === coverId;
          const label = `photograph ${index + 1}`;
          return (
            <li
              key={photo.key}
              className="photo"
              draggable
              data-dragged={dragged === photo.key}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                setDragged(photo.key);
              }}
              onDragEnd={() => setDragged(null)}
              onDragOver={(event) => dragged && event.preventDefault()}
              onDrop={(event) => {
                if (!dragged) return;
                event.preventDefault();
                move(dragged, index);
                setDragged(null);
              }}
            >
              <div className="photo-frame">
                <Image
                  src={photo.url}
                  alt={photo.name}
                  fill
                  sizes="240px"
                  unoptimized
                  draggable={false}
                />
                {isCover && <span className="photo-cover">Cover</span>}
              </div>
              {photo.progress !== undefined && (
                <p className="hint">
                  <progress max={100} value={photo.progress} aria-label={`Uploading ${label}`} />
                  {photo.progress === 100 ? " Processing…" : ` ${photo.progress}%`}
                </p>
              )}
              {photo.error && (
                <p className="field-error" role="alert">
                  {photo.error}
                </p>
              )}
              <div className="photo-actions">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(photo.key, index - 1)}
                  aria-label={`Move ${label} up`}
                >
                  Move up
                </button>
                <button
                  type="button"
                  disabled={index === photos.length - 1}
                  onClick={() => move(photo.key, index + 1)}
                  aria-label={`Move ${label} down`}
                >
                  Move down
                </button>
                {photo.mediaId && !isCover && (
                  <button
                    type="button"
                    onClick={() => setCoverId(photo.mediaId)}
                    aria-label={`Make ${label} the cover`}
                  >
                    Make cover
                  </button>
                )}
                {photo.error && photo.file && (
                  <button type="button" onClick={() => start(photo.key, photo.file!)}>
                    Try again
                  </button>
                )}
                {photo.progress === undefined && (
                  <>
                    <label className="link-button">
                      Replace
                      <input
                        className="visually-hidden"
                        type="file"
                        accept={ACCEPTED_IMAGES}
                        aria-label={`Replace ${label}`}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) replace(photo, file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (isCover) setCoverId(null);
                        setPhotos((list) => list.filter((item) => item.key !== photo.key));
                      }}
                      aria-label={`Remove ${label} from this post`}
                    >
                      Remove from post
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {photos.length > 0 && (
        <p className="hint">
          Removing a photograph here keeps it in the media library. Without a chosen cover, the
          first photograph is used.
        </p>
      )}
    </div>
  );
}
