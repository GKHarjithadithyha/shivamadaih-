import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_PDF_UPLOAD_BYTES,
  type AllowedDocumentMimeType,
  type AllowedImageMimeType,
} from "@/constants/media";
import {
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  ValidationError,
} from "@/lib/utils/errors";

function matchesPrefix(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectImageMimeType(bytes: Uint8Array): AllowedImageMimeType | null {
  // JPEG: FF D8 FF
  if (matchesPrefix(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (matchesPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    matchesPrefix(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
    matchesPrefix(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }

  return null;
}

export function detectPdfMimeType(bytes: Uint8Array): AllowedDocumentMimeType | null {
  // PDF: "%PDF-"
  if (matchesPrefix(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf";
  }

  return null;
}

export function validateImageUpload(options: {
  buffer: Uint8Array;
  declaredMimeType?: string;
  maxBytes?: number;
}): AllowedImageMimeType {
  const { buffer, declaredMimeType, maxBytes = MAX_IMAGE_UPLOAD_BYTES } = options;

  if (buffer.byteLength === 0) {
    throw new ValidationError("Uploaded image file is empty");
  }

  if (buffer.byteLength > maxBytes) {
    throw new PayloadTooLargeError(`Image exceeds maximum size of ${maxBytes} bytes`);
  }

  if (
    declaredMimeType &&
    !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(declaredMimeType)
  ) {
    throw new UnsupportedMediaTypeError(
      `Unsupported declared image MIME type: ${declaredMimeType}`,
    );
  }

  const detectedMimeType = detectImageMimeType(buffer);
  if (!detectedMimeType) {
    throw new UnsupportedMediaTypeError(
      "File contents do not match an allowed image format (JPEG, PNG, WebP)",
    );
  }

  if (declaredMimeType && declaredMimeType !== detectedMimeType) {
    throw new UnsupportedMediaTypeError(
      `Declared image type (${declaredMimeType}) does not match file signature (${detectedMimeType})`,
    );
  }

  return detectedMimeType;
}

export function validatePdfUpload(options: {
  buffer: Uint8Array;
  declaredMimeType?: string;
  maxBytes?: number;
}): AllowedDocumentMimeType {
  const { buffer, declaredMimeType, maxBytes = MAX_PDF_UPLOAD_BYTES } = options;

  if (buffer.byteLength === 0) {
    throw new ValidationError("Uploaded PDF file is empty");
  }

  if (buffer.byteLength > maxBytes) {
    throw new PayloadTooLargeError(`PDF exceeds maximum size of ${maxBytes} bytes`);
  }

  if (
    declaredMimeType &&
    !(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(declaredMimeType)
  ) {
    throw new UnsupportedMediaTypeError(`Unsupported document MIME type: ${declaredMimeType}`);
  }

  const detectedMimeType = detectPdfMimeType(buffer);
  if (!detectedMimeType) {
    throw new UnsupportedMediaTypeError("File contents do not match a valid PDF signature");
  }

  return detectedMimeType;
}
