import { getPublicEnv } from "@/config/public-env";

/** Address of a file in one of the public buckets. */
export function publicFileUrl(file: { bucket_name: string; storage_path: string }): string {
  return `${getPublicEnv().supabaseUrl}/storage/v1/object/public/${file.bucket_name}/${file.storage_path}`;
}
