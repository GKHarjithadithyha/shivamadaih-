// Pure planning for scripts/import-gallery.ts: decides, without touching anything, what the import
// of public/gallery would do. Kept apart so the rules can be tested without a database.
import { createHash } from "node:crypto";

export const GALLERY_BUCKET = "public-portfolio";

const CATEGORIES = {
  Work: "development_work",
  Inauguration: "function_inauguration",
  "Public Meeting": "public_meeting",
} as const;
type Category = (typeof CATEGORIES)[keyof typeof CATEGORIES];

export interface ManifestImage {
  id: string;
  category: string;
  approved?: boolean;
  location?: string;
  locationKn?: string;
}
export interface ManifestAlbum {
  id: string;
  category: string;
  title: string;
  titleKn?: string;
  photos: string[];
}
export interface Manifest {
  albums: ManifestAlbum[];
  images: ManifestImage[];
}

/** What the script measured in the file on disk. */
export interface FileFacts {
  sha256: string;
  size: number;
  width: number;
  height: number;
  /** EXIF, XMP or IPTC data is present (it can carry GPS and camera details). */
  embedded: boolean;
}

/** What the target project already holds. */
export interface Existing {
  /** sha256 of an active media row in the gallery bucket, mapped to its id. */
  mediaBySha: Map<string, string>;
  /** Storage path of an active media row in the gallery bucket, mapped to its sha256. */
  rowAtPath: Map<string, string | null>;
  /** Storage path of an object already in the bucket, mapped to the sha256 of its bytes. */
  objectAtPath: Map<string, string>;
  /** Ids of albums that already exist, deleted or not. */
  albumIds: Set<string>;
}

export interface MediaRow {
  id: string;
  bucket_name: typeof GALLERY_BUCKET;
  storage_path: string;
  original_filename: string;
  mime_type: "image/webp";
  file_size: number;
  width: number;
  height: number;
  sha256: string;
  category: Category;
  approval_status: "approved" | "pending";
  location_en: string | null;
  location_kn: string | null;
}

export type PhotoStep =
  | { id: string; path: string; action: "reuse"; mediaId: string }
  | { id: string; path: string; action: "upload" | "record"; row: MediaRow }
  | { id: string; path: string; action: "refuse"; reason: string };

export type AlbumStep =
  | {
      id: string;
      action: "create";
      row: {
        id: string;
        title_en: string;
        title_kn: string | null;
        category: Category;
        publication_status: "draft";
      };
      mediaIds: string[];
    }
  | { id: string; action: "keep" | "blocked"; albumId: string; reason: string };

/** A stable UUID derived from a name, so a second run finds what the first one made. */
export function stableUuid(name: string) {
  const hex = createHash("sha256").update(name).digest("hex");
  const variant = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const clean = (value: string | undefined) => value?.trim() || null;

export function planGallery(
  manifest: Manifest,
  files: Map<string, FileFacts | null>,
  existing: Existing,
): { photos: PhotoStep[]; albums: AlbumStep[] } {
  const photos = manifest.images.map((image): PhotoStep => {
    const path = `gallery/${image.id}.webp`;
    const refuse = (reason: string): PhotoStep => ({
      id: image.id,
      path,
      action: "refuse",
      reason,
    });
    const file = files.get(image.id);
    const category = CATEGORIES[image.category as keyof typeof CATEGORIES];
    if (!/^[a-z]+-\d{2}$/.test(image.id)) return refuse("unexpected id");
    if (!file) return refuse(`${image.id}.webp is missing`);
    if (file.embedded) return refuse("the file carries EXIF, XMP or IPTC data");
    if (!category) return refuse(`unknown category "${image.category}"`);

    const reuse = existing.mediaBySha.get(file.sha256);
    if (reuse) return { id: image.id, path, action: "reuse", mediaId: reuse };
    if (existing.rowAtPath.has(path)) return refuse("another photograph is recorded at this path");
    const object = existing.objectAtPath.get(path);
    if (object && object !== file.sha256) return refuse("a different file is stored at this path");

    return {
      id: image.id,
      path,
      // The bytes are already stored (an earlier run stopped early): only the record is missing.
      action: object ? "record" : "upload",
      row: {
        id: stableUuid(`gallery-photo:${image.id}:${file.sha256}`),
        bucket_name: GALLERY_BUCKET,
        storage_path: path,
        original_filename: `${image.id}.webp`,
        mime_type: "image/webp",
        file_size: file.size,
        width: file.width,
        height: file.height,
        sha256: file.sha256,
        category,
        approval_status: image.approved === true ? "approved" : "pending",
        location_en: clean(image.location),
        location_kn: clean(image.locationKn),
      },
    };
  });

  const mediaId = new Map(
    photos.flatMap((step) =>
      step.action === "reuse"
        ? [[step.id, step.mediaId] as const]
        : step.action === "refuse"
          ? []
          : [[step.id, step.row.id] as const],
    ),
  );

  const albums = manifest.albums.map((album): AlbumStep => {
    const albumId = stableUuid(`gallery-album:${album.id}`);
    const category = CATEGORIES[album.category as keyof typeof CATEGORIES];
    if (existing.albumIds.has(albumId)) {
      return { id: album.id, action: "keep", albumId, reason: "already imported; left as it is" };
    }
    const missing = album.photos.filter((photo) => !mediaId.has(photo));
    if (!category || !album.title.trim() || album.photos.length === 0 || missing.length > 0) {
      return {
        id: album.id,
        action: "blocked",
        albumId,
        reason: missing.length
          ? `photographs not importable: ${missing.join(", ")}`
          : "missing category, title or photographs",
      };
    }
    return {
      id: album.id,
      action: "create",
      row: {
        id: albumId,
        title_en: album.title.trim(),
        title_kn: clean(album.titleKn),
        category,
        publication_status: "draft",
      },
      mediaIds: [...new Set(album.photos.map((photo) => mediaId.get(photo)!))],
    };
  });

  return { photos, albums };
}
