"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";

import type { PublicationStatus } from "@/types/domain";
import type { ActionResult } from "@/types/action";
import { createTag, savePost } from "@/modules/cms/actions";
import type { PostDetail } from "@/modules/cms/queries";
import type { PostInput } from "@/modules/cms/schema";
import { SECTIONS, type SectionKey } from "@/modules/cms/sections";

import { Dialog } from "./dialog";
import { PhotoManager, type Photo } from "./photo-manager";
import { useToast } from "./toast";
import { Badge } from "./ui";

interface Tag {
  id: string;
  name_en: string;
  name_kn: string | null;
}

const STAGE_LABELS: Record<string, string> = {
  proposed: "Proposed",
  approved: "Approved",
  upcoming: "Upcoming",
  in_progress: "In progress",
  completed: "Completed",
};

const LANGUAGES = [
  { key: "en", label: "English", title: "titleEn", description: "descriptionEn" },
  { key: "kn", label: "ಕನ್ನಡ", title: "titleKn", description: "descriptionKn" },
] as const;

export function PostEditor({
  section,
  post,
  tags: initialTags,
  startCompleting = false,
}: {
  section: SectionKey;
  post: PostDetail | null;
  tags: Tag[];
  startCompleting?: boolean;
}) {
  const router = useRouter();
  const notify = useToast();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [language, setLanguage] = useState<"en" | "kn">("en");
  const [text, setText] = useState({
    titleEn: post?.title_en ?? "",
    titleKn: post?.title_kn ?? "",
    descriptionEn: post?.description_en ?? "",
    descriptionKn: post?.description_kn ?? "",
  });
  const statuses: readonly string[] = SECTIONS[section].projectStatuses;
  const [projectStatus, setProjectStatus] = useState(
    post?.project_status ?? (statuses.includes("upcoming") ? "upcoming" : (statuses[0] ?? null)),
  );
  const [isFeatured, setIsFeatured] = useState(post?.is_featured ?? false);
  const isProject = SECTIONS[section].category === "development_work";
  const [archive, setArchive] = useState({
    locationEn: post?.location_en ?? "",
    locationKn: post?.location_kn ?? "",
    eventDate: post?.event_date ?? "",
    startDate: post?.start_date ?? "",
    completionDate: post?.completion_date ?? "",
    budget: post?.budget?.toString() ?? "",
    sourceUrl: post?.source_url ?? "",
  });
  const [photos, setPhotos] = useState<Photo[]>(
    (post?.photos ?? []).map((photo) => ({ ...photo, key: photo.id, mediaId: photo.id })),
  );
  const [coverId, setCoverId] = useState(post?.cover_image_id ?? null);
  const [tags, setTags] = useState(initialTags);
  const [tagIds, setTagIds] = useState(post?.tagIds ?? []);
  const [newTag, setNewTag] = useState({ en: "", kn: "" });
  const [error, setError] = useState("");
  const [completing, setCompleting] = useState(startCompleting);

  const status = (post?.publication_status ?? "draft") as PublicationStatus;
  const uploading = photos.some((photo) => photo.progress !== undefined);
  const failed = photos.some((photo) => photo.error);

  const snapshot = JSON.stringify([
    text,
    archive,
    projectStatus,
    isFeatured,
    photos.map((photo) => photo.mediaId ?? photo.key),
    coverId,
    tagIds,
  ]);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = snapshot !== savedSnapshot;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save(publicationStatus: PublicationStatus, completePublish: boolean | null = null) {
    setError("");
    if (uploading) return setError("Wait until the photographs have finished uploading.");
    if (failed) return setError("Some photographs failed. Try them again or remove them.");
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await savePost({
          id: post?.id ?? null,
          section,
          projectStatus: projectStatus as PostInput["projectStatus"],
          ...text,
          locationEn: archive.locationEn,
          locationKn: archive.locationKn,
          eventDate: archive.eventDate || null,
          startDate: isProject ? archive.startDate || null : null,
          completionDate: isProject ? archive.completionDate || null : null,
          budget: isProject && archive.budget ? Number(archive.budget) : null,
          sourceUrl: archive.sourceUrl,
          publicationStatus,
          isFeatured,
          mediaIds: photos.flatMap((photo) => photo.mediaId ?? []),
          coverId,
          tagIds,
          expectedUpdatedAt: post?.updated_at ?? null,
          completePublish,
        });
      } catch {
        result = { ok: false, error: "No connection. Your changes are still here. Try again." };
      }
      if (!result.ok) return setError(result.error);
      setSavedSnapshot(snapshot);
      setCompleting(false);
      if (result.message) notify(result.message);
      const here = window.location.pathname + window.location.search;
      if (result.redirectTo && result.redirectTo !== here) {
        router.push(result.redirectTo);
      } else router.refresh();
    });
  }

  function addTag() {
    startTransition(async () => {
      const result = await createTag(newTag.en, newTag.kn).catch(() => ({
        error: "No connection. Try again.",
      }));
      if ("error" in result) return setError(result.error);
      setTags((list) => [...list, result.tag]);
      setTagIds((list) => [...list, result.tag.id]);
      setNewTag({ en: "", kn: "" });
    });
  }

  const alert = error && (
    <p className="alert alert-error" role="alert">
      {error}
    </p>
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
          <h2>Content</h2>
          <Badge value={status} />
        </div>
        <div className="tabs" role="group" aria-label="Content language">
          {LANGUAGES.map((item) => (
            <button
              key={item.key}
              type="button"
              lang={item.key}
              aria-pressed={language === item.key}
              onClick={() => setLanguage(item.key)}
            >
              {item.label}
              {!text[item.title].trim() && <span className="tab-note"> (no title)</span>}
            </button>
          ))}
        </div>
        {LANGUAGES.map((item) => (
          <div key={item.key} hidden={language !== item.key}>
            <div className="field">
              <label htmlFor={`${id}-title-${item.key}`}>Title ({item.label})</label>
              <input
                id={`${id}-title-${item.key}`}
                lang={item.key}
                maxLength={200}
                value={text[item.title]}
                onChange={(event) => setText({ ...text, [item.title]: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor={`${id}-description-${item.key}`}>Description ({item.label})</label>
              <textarea
                id={`${id}-description-${item.key}`}
                lang={item.key}
                rows={8}
                maxLength={20000}
                value={text[item.description]}
                onChange={(event) => setText({ ...text, [item.description]: event.target.value })}
              />
            </div>
          </div>
        ))}
        {statuses.length > 1 && (
          <div className="field">
            <label htmlFor={`${id}-project`}>Project status</label>
            <select
              id={`${id}-project`}
              value={projectStatus ?? ""}
              onChange={(event) => setProjectStatus(event.target.value)}
            >
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {STAGE_LABELS[value] ?? value}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="columns">
          {(
            [
              ["locationEn", "Location (English)", "en"],
              ["locationKn", "Location (ಕನ್ನಡ)", "kn"],
            ] as const
          ).map(([key, label, lang]) => (
            <div key={key} className="field">
              <label htmlFor={`${id}-${key}`}>{label}</label>
              <input
                id={`${id}-${key}`}
                lang={lang}
                maxLength={200}
                value={archive[key]}
                onChange={(event) => setArchive({ ...archive, [key]: event.target.value })}
              />
            </div>
          ))}
          {(
            [
              ["eventDate", "Event date", true],
              ["startDate", "Start date", isProject],
              ["completionDate", "Completion date", isProject],
            ] as const
          )
            .filter(([, , shown]) => shown)
            .map(([key, label]) => (
              <div key={key} className="field">
                <label htmlFor={`${id}-${key}`}>{label}</label>
                <input
                  id={`${id}-${key}`}
                  type="date"
                  value={archive[key]}
                  onChange={(event) => setArchive({ ...archive, [key]: event.target.value })}
                />
              </div>
            ))}
          {isProject && (
            <div className="field">
              <label htmlFor={`${id}-budget`}>Budget in rupees (optional)</label>
              <input
                id={`${id}-budget`}
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={archive.budget}
                onChange={(event) => setArchive({ ...archive, budget: event.target.value })}
              />
            </div>
          )}
          <div className="field">
            <label htmlFor={`${id}-source`}>Source link (optional)</label>
            <input
              id={`${id}-source`}
              type="url"
              placeholder="https://"
              maxLength={500}
              value={archive.sourceUrl}
              onChange={(event) => setArchive({ ...archive, sourceUrl: event.target.value })}
            />
          </div>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(event) => setIsFeatured(event.target.checked)}
          />
          Feature on the homepage
        </label>
      </section>

      <section className="card">
        <h2>Photographs</h2>
        <PhotoManager
          photos={photos}
          setPhotos={setPhotos}
          coverId={coverId}
          setCoverId={setCoverId}
        />
      </section>

      <section className="card">
        <h2>Tags</h2>
        {tags.length > 0 && (
          <div className="tags">
            {tags.map((tag) => (
              <label key={tag.id} className="check">
                <input
                  type="checkbox"
                  checked={tagIds.includes(tag.id)}
                  onChange={(event) =>
                    setTagIds((list) =>
                      event.target.checked
                        ? [...list, tag.id]
                        : list.filter((item) => item !== tag.id),
                    )
                  }
                />
                {tag.name_en}
                {tag.name_kn && <span lang="kn"> / {tag.name_kn}</span>}
              </label>
            ))}
          </div>
        )}
        <div
          className="columns columns-action"
          onKeyDown={(event) => {
            // Enter in a tag field adds the tag instead of saving the post.
            if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
            event.preventDefault();
            if (!pending && newTag.en.trim()) addTag();
          }}
        >
          <div className="field">
            <label htmlFor={`${id}-tag-en`}>New tag (English)</label>
            <input
              id={`${id}-tag-en`}
              maxLength={60}
              value={newTag.en}
              onChange={(event) => setNewTag({ ...newTag, en: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-tag-kn`}>New tag (ಕನ್ನಡ)</label>
            <input
              id={`${id}-tag-kn`}
              lang="kn"
              maxLength={60}
              value={newTag.kn}
              onChange={(event) => setNewTag({ ...newTag, kn: event.target.value })}
            />
          </div>
          <button
            type="button"
            className="button button-secondary"
            disabled={pending || !newTag.en.trim()}
            onClick={addTag}
          >
            Add tag
          </button>
        </div>
      </section>

      <div className="save-bar">
        {!completing && alert}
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
          {status !== "draft" && (
            <button
              type="button"
              className="button button-secondary"
              disabled={pending}
              onClick={() => save("draft")}
            >
              {status === "published" ? "Unpublish" : "Restore to drafts"}
            </button>
          )}
          {post && status !== "archived" && (
            <button
              type="button"
              className="button button-secondary"
              disabled={pending}
              onClick={() => save("archived")}
            >
              Archive
            </button>
          )}
          {post && section === "upcoming-projects" && (
            <button
              type="button"
              className="button button-secondary"
              disabled={pending}
              onClick={() => {
                setError("");
                setCompleting(true);
              }}
            >
              Mark as completed
            </button>
          )}
          {dirty && <span className="muted">Unsaved changes</span>}
        </div>
      </div>

      <Dialog open={completing} title="Mark as completed?" onClose={() => setCompleting(false)}>
        <p>
          This project moves from Upcoming projects to Completed works. Its text, photographs and
          tags are kept, along with any changes you have made on this page. To add photographs of
          the finished work first, choose Go back.
        </p>
        {alert}
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={pending}
            onClick={() => save("published", true)}
          >
            {pending ? "Please wait…" : "Complete and publish"}
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={pending}
            onClick={() => save("draft", false)}
          >
            Complete as draft
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={pending}
            onClick={() => setCompleting(false)}
          >
            Go back
          </button>
        </div>
      </Dialog>
    </form>
  );
}
