"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { useToast } from "./toast";
import { ACCEPTED_IMAGES, uploadPhoto } from "./upload";

/** Uploads photographs straight away and refreshes the page. */
export function PhotoUploader({ url, bucket }: { url: string; bucket?: string }) {
  const id = useId();
  const router = useRouter();
  const notify = useToast();
  const [status, setStatus] = useState<{ label: string; percent: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [dropping, setDropping] = useState(false);

  async function upload(files: File[]) {
    if (status || files.length === 0) return;
    const failed: string[] = [];
    const repeats: string[] = [];
    for (const [index, file] of files.entries()) {
      const label = `${file.name} (${index + 1} of ${files.length})`;
      setStatus({ label, percent: 0 });
      try {
        const photo = await uploadPhoto(
          url,
          file,
          (percent) => setStatus({ label, percent }),
          bucket,
        );
        if (photo.duplicate) repeats.push(`${file.name} is already in the library.`);
        else if (photo.similar?.length) {
          repeats.push(
            `${file.name} looks like ${photo.similar.length} photograph(s) already in the library.`,
          );
        }
      } catch (error) {
        failed.push(`${file.name}: ${(error as Error).message}`);
      }
    }
    setStatus(null);
    setErrors(failed);
    setWarnings(repeats);
    const done = files.length - failed.length;
    if (done > 0) {
      notify(`${done} ${done === 1 ? "photograph" : "photographs"} uploaded.`);
      router.refresh();
    }
  }

  return (
    <div
      className="dropzone"
      data-active={dropping}
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        void upload([...event.dataTransfer.files]);
      }}
    >
      <label htmlFor={id} className="button button-secondary">
        Choose photographs
      </label>
      <input
        id={id}
        className="visually-hidden"
        type="file"
        accept={ACCEPTED_IMAGES}
        multiple
        disabled={status !== null}
        onChange={(event) => {
          void upload([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <p className="hint">Or drop them here. JPEG, PNG or WebP, up to 10 MB each.</p>
      {status && (
        <p role="status">
          <progress max={100} value={status.percent} aria-label="Upload progress" /> {status.label}
        </p>
      )}
      {errors.map((error) => (
        <p key={error} className="field-error" role="alert">
          {error}
        </p>
      ))}
      {warnings.map((warning) => (
        <p key={warning} className="hint" role="status">
          {warning} Check the library before using it, to avoid showing the same photograph twice.
        </p>
      ))}
    </div>
  );
}
