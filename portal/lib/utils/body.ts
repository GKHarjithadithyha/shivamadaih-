import { PayloadTooLargeError, ValidationError } from "./errors";

/** Refuses by header, before an oversized body is read into memory. */
export function assertBodySize(request: Request, maxBytes: number, message?: string): void {
  const length = Number(request.headers.get("content-length"));
  // Without a length the size is unknown until it is too late. Browsers always send it.
  if (!length) throw new ValidationError("The request has no content length.");
  if (length > maxBytes) throw new PayloadTooLargeError(message);
}
