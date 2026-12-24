"use client";

import Image from "next/image";
import { useId, useState } from "react";

import { ACCEPTED_IMAGES, uploadPhoto } from "./upload";

/** Uploads one image and submits its media id with the surrounding form. */
export function ImageField({
  label,
  name,
  bucket,
  initial,
}: {
  label: string;
  name: string;
  bucket: "profile-images" | "website-assets" | "public-portfolio";
  initial: { id: string; url: string } | null;
}) {
  const id = useId();
  const [image, setImage] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    setProgress(0);
    try {
      setImage(await uploadPhoto("/api/v1/admin/media", file, setProgress, bucket));
    } catch (cause) {
      setError((cause as Error).message);
    }
    setProgress(null);
  }

  return (
    <div className="field image-field" role="group" aria-label={label}>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={image?.id ?? ""} />
      {image && (
        <div className="photo-frame">
          <Image src={image.url} alt={label} fill sizes="200px" unoptimized />
        </div>
      )}
      <div className="actions">
        <label htmlFor={id} className="button button-secondary">
          {image ? "Replace" : "Upload"}
          <span className="visually-hidden"> {label}</span>
        </label>
        <input
          id={id}
          className="visually-hidden"
          type="file"
          accept={ACCEPTED_IMAGES}
          disabled={progress !== null}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {image && (
          <button
            type="button"
            className="button button-secondary"
            disabled={progress !== null}
            onClick={() => setImage(null)}
          >
            Remove<span className="visually-hidden"> {label}</span>
          </button>
        )}
      </div>
      {progress !== null && (
        <progress max={100} value={progress} aria-label={`Uploading ${label}`} />
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
