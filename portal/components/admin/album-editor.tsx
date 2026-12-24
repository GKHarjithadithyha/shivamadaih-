"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import type { ActionResult } from "@/types/action";
import type { PublicationStatus } from "@/types/domain";
import { saveAlbum } from "@/modules/albums/actions";
import type { AlbumInput } from "@/modules/albums/schema";
import type { getAlbum } from "@/modules/albums/queries";

import { PhotoManager, type Photo } from "./photo-manager";
import { useToast } from "./toast";
import { Badge } from "./ui";

type Album = NonNullable<Awaited<ReturnType<typeof getAlbum>>>;

/** Album text, date and ordered photographs, saved in one transaction. */
export function AlbumEditor({ album }: { album: Album | null }) {
  const router = useRouter();
  const notify = useToast();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState({
    titleEn: album?.title_en ?? "",
    titleKn: album?.title_kn ?? "",
    descriptionEn: album?.description_en ?? "",
    descriptionKn: album?.description_kn ?? "",
  });
  const [eventDate, setEventDate] = useState(album?.event_date ?? "");
  const [category, setCategory] = useState<AlbumInput["category"]>(album?.category ?? null);
  const [photos, setPhotos] = useState<Photo[]>(
    (album?.photos ?? []).map((photo) => ({ ...photo, key: photo.id, mediaId: photo.id })),
  );
  const [coverId, setCoverId] = useState(album?.cover_image_id ?? null);
  const [error, setError] = useState("");
  const status = (album?.publication_status ?? "draft") as PublicationStatus;

  function save(publicationStatus: PublicationStatus) {
    setError("");
    if (photos.some((photo) => photo.progress !== undefined)) {
      return setError("Wait until the photographs have finished uploading.");
    }
    if (photos.some((photo) => photo.error)) {
      return setError("Some photographs failed. Try them again or remove them.");
    }
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await saveAlbum({
          id: album?.id ?? null,
          ...text,
          eventDate: eventDate || null,
          category,
          publicationStatus,
          mediaIds: photos.flatMap((photo) => photo.mediaId ?? []),
          coverId,
          expectedUpdatedAt: album?.updated_at ?? null,
        });
      } catch {
        result = { ok: false, error: "No connection. Your changes are still here. Try again." };
      }
      if (!result.ok) return setError(result.error);
      if (result.message) notify(result.message);
      if (result.redirectTo && result.redirectTo !== window.location.pathname) {
        router.push(result.redirectTo);
      } else router.refresh();
    });
  }

  const textField = (key: keyof typeof text, label: string, lang: "en" | "kn", rows?: number) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      {rows ? (
        <textarea
          id={`${id}-${key}`}
          lang={lang}
          rows={rows}
          maxLength={5000}
          value={text[key]}
          onChange={(event) => setText({ ...text, [key]: event.target.value })}
        />
      ) : (
        <input
          id={`${id}-${key}`}
          lang={lang}
          maxLength={200}
          value={text[key]}
          onChange={(event) => setText({ ...text, [key]: event.target.value })}
        />
      )}
    </div>
  );

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        save(status);
      }}
    >
      <section className="card">
        <div className="card-title">
          <h2>Album</h2>
          <Badge value={status} />
        </div>
        <div className="columns">
          {textField("titleEn", "Title (English)", "en")}
          {textField("titleKn", "Title (ಕನ್ನಡ)", "kn")}
          {textField("descriptionEn", "Description (English)", "en", 4)}
          {textField("descriptionKn", "Description (ಕನ್ನಡ)", "kn", 4)}
        </div>
        <div className="field">
          <label htmlFor={`${id}-date`}>Event date</label>
          <input
            id={`${id}-date`}
            type="date"
            value={eventDate}
            onChange={(event) => setEventDate(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-category`}>Show as a photo strip in</label>
          <select
            id={`${id}-category`}
            value={category ?? ""}
            onChange={(event) =>
              setCategory((event.target.value || null) as AlbumInput["category"])
            }
          >
            <option value="">Photo albums only</option>
            <option value="development_work">Development works</option>
            <option value="function_inauguration">Inaugurations</option>
            <option value="public_meeting">Public meetings</option>
          </select>
          <p className="hint">A published album also shows on the home page and in that section.</p>
        </div>
      </section>
      <section className="card">
        <h2>Photographs</h2>
        <p className="muted">
          Drag to reorder. Choose several files at once to upload them together.
        </p>
        <PhotoManager
          photos={photos}
          setPhotos={setPhotos}
          coverId={coverId}
          setCoverId={setCoverId}
        />
      </section>
      <div className="save-bar">
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          {status !== "published" && (
            <button
              type="button"
              className="button"
              disabled={pending}
              onClick={() => save("published")}
            >
              Publish
            </button>
          )}
          <button
            type="submit"
            className={status === "published" ? "button" : "button button-secondary"}
            disabled={pending}
          >
            {pending ? "Saving…" : status === "draft" ? "Save draft" : "Save changes"}
          </button>
          {status === "published" && (
            <button
              type="button"
              className="button button-secondary"
              disabled={pending}
              onClick={() => save("draft")}
            >
              Unpublish
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
