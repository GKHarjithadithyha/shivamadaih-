"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { ALLOWED_DOCUMENT_MIME_TYPES, MAX_PDF_UPLOAD_BYTES } from "@/constants";

import { useToast } from "./toast";
import { sendFile } from "./upload";

/** Uploads or replaces the PDF of a publication. The server removes the old file. */
export function PdfUploader({ url, current }: { url: string; current: string | null }) {
  const id = useId();
  const router = useRouter();
  const notify = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function choose(file: File | undefined) {
    setError("");
    if (!file) return;
    if (!(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      return setError("Choose a PDF file.");
    }
    if (file.size > MAX_PDF_UPLOAD_BYTES) return setError("The PDF is larger than 50 MB.");
    const body = new FormData();
    body.set("file", file);
    setProgress(0);
    try {
      await sendFile(url, body, setProgress, "The upload failed. Try again.");
      notify(current ? "PDF replaced." : "PDF uploaded.");
      router.refresh();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{current ? "Replace the PDF" : "Upload the PDF"}</label>
      <input
        id={id}
        type="file"
        accept="application/pdf"
        disabled={progress !== null}
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {progress !== null && (
        <p className="hint" role="status">
          Uploading <progress max={100} value={progress} /> {progress}%
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <p className="hint">PDF only, up to 50 MB.</p>
    </div>
  );
}
