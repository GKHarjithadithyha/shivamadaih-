"use client";

import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_UPLOAD_BYTES } from "@/constants";
import type { ApiResponse } from "@/types/api";

export interface UploadedPhoto {
  id: string;
  name: string;
  url: string;
  /** Set when the same file is already in the library. */
  duplicate?: { id: string; url: string } | null;
  /** Visually similar photographs already in the library. */
  similar?: { id: string; url: string; distance: number }[];
}

export const ACCEPTED_IMAGES = ALLOWED_IMAGE_MIME_TYPES.join(",");

export function checkPhoto(file: File): string | null {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Use a JPEG, PNG or WebP photograph.";
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return "The photograph is larger than 10 MB.";
  return null;
}

/** Uploads one photograph. XMLHttpRequest is used because fetch cannot report upload progress. */
export function uploadPhoto(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
  bucket?: string,
): Promise<UploadedPhoto> {
  const problem = checkPhoto(file);
  if (problem) return Promise.reject(new Error(problem));
  const body = new FormData();
  body.set("file", file);
  if (bucket) body.set("bucket", bucket);
  return sendFile(url, body, onProgress, "The upload failed. Try a smaller photograph.");
}

/** Posts a multipart form and resolves with the API's data. */
export function sendFile<T>(
  url: string,
  body: FormData,
  onProgress: (percent: number) => void,
  fallbackError: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      const response = request.response as ApiResponse<T> | null;
      if (response?.success && response.data) resolve(response.data);
      else
        reject(new Error(response && !response.success ? response.error.message : fallbackError));
    };
    request.onerror = () => reject(new Error("The connection was lost. Try again."));
    request.send(body);
  });
}
