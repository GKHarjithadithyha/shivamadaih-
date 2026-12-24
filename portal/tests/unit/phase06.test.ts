import { it, expect } from "vitest";
import sharp from "sharp";
import { newsSchema } from "@/modules/news/schema";
import { albumInputSchema } from "@/modules/albums/schema";
import { publicationSchema } from "@/modules/publications/schema";
import { statSchema, profileSchema } from "@/modules/constituency/schema";
import { activeSchema, rolesSchema, inviteSchema } from "@/modules/staff/schema";
import { reviewSchema } from "@/modules/media/schema";
import { postInputSchema } from "@/modules/cms/schema";
import { csvCell } from "@/modules/complaints/csv";
import { perceptualHash, hammingDistance } from "@/modules/media/hash";
const id = "00000000-0000-4000-8000-000000000001";
it("checks bilingual news, source and dates", () => {
  const news = { title_kn: "Title", category: "video", news_date: "2026-12-24" };
  expect(newsSchema.parse(news).title_en).toBeNull();
  for (const change of [
    { title_kn: " " },
    { category: "other" },
    { source_url: "javascript:alert(1)" },
    { news_date: "2026-02-30" },
  ])
    expect(newsSchema.safeParse({ ...news, ...change }).success).toBe(false);
});
it("validates album membership and project fields", () => {
  const album = {
    id: null,
    titleEn: "Road",
    titleKn: "",
    descriptionEn: "",
    descriptionKn: "",
    mediaIds: [id],
    coverId: id,
    publicationStatus: "draft",
    eventDate: null,
    expectedUpdatedAt: null,
  };
  expect(albumInputSchema.parse(album).coverId).toBe(id);
  for (const mediaIds of [[], [id, id]])
    expect(albumInputSchema.safeParse({ ...album, mediaIds }).success).toBe(false);
  const post = {
    ...album,
    section: "upcoming-projects",
    projectStatus: "approved",
    budget: 12.5,
    isFeatured: false,
    tagIds: [],
    completePublish: null,
  };
  expect(postInputSchema.parse(post).budget).toBe(12.5);
  expect(postInputSchema.safeParse({ ...post, budget: -1 }).success).toBe(false);
});
it("handles checkboxes and verified stats", () => {
  expect(profileSchema.parse({ is_public: "on" }).is_public).toBe(true);
  expect(publicationSchema.parse({ title_en: "Book", language: "kn" }).allow_download).toBe(false);
  expect(
    statSchema.safeParse({ label_en: "Wards", value: "22", verified_on: "2026-12-24" }).success,
  ).toBe(false);
});
it("validates staff roles, active flags and reviews", () => {
  expect(activeSchema.parse({ id, active: "false" }).active).toBe(false);
  expect(activeSchema.safeParse({ id, active: "on" }).success).toBe(false);
  expect(rolesSchema.safeParse({ id, role: [] }).success).toBe(false);
  expect(
    inviteSchema.safeParse({ email: "bad", full_name: "Name", role: "super_admin" }).success,
  ).toBe(false);
  expect(reviewSchema.parse({ id, category: "", approval_status: "pending" }).category).toBeNull();
});
it("escapes formulas, delimiters and embedded quotes", () => {
  for (const value of ["=1", "+2", "-2", "@A", "  =1", "\t1", "\r1", "\n1"])
    expect(csvCell(value)).toBe('"' + "'" + value + '"');
  expect(csvCell('a,"b"')).toBe('"a,""b"""');
});
it("compares all 64 bits of a difference hash", async () => {
  const image = await sharp({ create: { width: 18, height: 16, channels: 3, background: "white" } })
    .png()
    .toBuffer();
  const hash = await perceptualHash(image);
  expect(hash).toBe("0000000000000000");
  expect(hammingDistance(hash, "8000000000000001")).toBe(2);
  expect(hammingDistance(hash, "ffffffffffffffff")).toBe(64);
});
