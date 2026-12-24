import "server-only";
import sharp from "sharp";
import { publicFileUrl } from "@/lib/storage/public-url";
import { unwrap } from "@/lib/supabase/db-error";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
// Difference hash: eight adjacent brightness comparisons per row.
export async function perceptualHash(buffer: Buffer) {
  const pixels = await sharp(buffer)
    .resize(9, 8, { fit: "fill" })
    .removeAlpha()
    .greyscale()
    .raw()
    .toBuffer();
  let bits = "";
  for (let i = 0; i < 72; i++) if (i % 9 !== 8) bits += pixels[i]! > pixels[i + 1]! ? "1" : "0";
  return BigInt("0b" + bits)
    .toString(16)
    .padStart(16, "0");
}
export function hammingDistance(a: string, b: string) {
  return (BigInt("0x" + a) ^ BigInt("0x" + b)).toString(2).replaceAll("0", "").length;
}
export async function findMatches(
  db: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  sha: string,
  hash: string,
  bucket: string,
) {
  const library = () =>
    db
      .from("media")
      .select("id,bucket_name,storage_path,sha256,perceptual_hash")
      .is("deleted_at", null)
      .neq("bucket_name", "original-photos");
  const exact = unwrap(await library().eq("bucket_name", bucket).eq("sha256", sha).limit(1))[0];
  if (exact) return { duplicate: { id: exact.id, url: publicFileUrl(exact) }, similar: [] };
  const similar: { id: string; url: string; distance: number }[] = [];
  for (let offset = 0; ; offset += 500) {
    const rows = unwrap(
      await library()
        .not("perceptual_hash", "is", null)
        .order("id")
        .range(offset, offset + 499),
    );
    for (const row of rows) {
      if (!row.perceptual_hash || row.sha256 === sha) continue;
      const distance = hammingDistance(hash, row.perceptual_hash);
      if (distance <= 5) similar.push({ id: row.id, url: publicFileUrl(row), distance });
    }
    if (rows.length < 500) break;
  }
  return {
    duplicate: null,
    similar: similar.sort((a, b) => a.distance - b.distance),
  };
}
