import sharp from "sharp";
import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/admin/media/route";
import { POST as evidence } from "@/app/api/v1/admin/complaints/[id]/photos/route";
import { deleteMedia } from "@/modules/media/actions";
import { setPublicationStatus } from "@/modules/publications/actions";
import { updateStatus } from "@/modules/complaints/actions";
import { savePost } from "@/modules/cms/actions";

const id = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const row = {
  id,
  bucket_name: "public-portfolio",
  storage_path: "a.webp",
  original_filename: "a.png",
};
const chain = () => vi.fn().mockReturnThis();
const query = {
  select: chain(),
  eq: chain(),
  is: chain(),
  neq: chain(),
  not: chain(),
  in: vi.fn().mockResolvedValue({ error: null }),
  order: chain(),
  insert: chain(),
  delete: chain(),
  update: chain(),
  limit: vi.fn().mockResolvedValue({ data: [] }),
  range: vi.fn().mockResolvedValue({ data: [] }),
  single: vi.fn().mockResolvedValue({ data: row }),
  maybeSingle: vi.fn(),
};
const storage = {
  upload: vi.fn().mockResolvedValue({}),
  remove: vi.fn().mockResolvedValue({ data: [row] }),
};
const adminRemove = vi.fn().mockResolvedValue({ data: [row] });
const rpc = vi.fn().mockResolvedValue({ data: id });
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/staff", () => ({ requireStaff: () => ({ id }) }));
vi.mock("@/lib/storage/public-url", () => ({ publicFileUrl: () => "/a.webp" }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({ rpc, from: () => query, storage: { from: () => storage } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: () => query,
    storage: { from: () => ({ remove: adminRemove }) },
  }),
}));

async function photo() {
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: "blue" } })
    .png()
    .toBuffer();
  const body = new FormData();
  body.set("file", new Blob([Uint8Array.from(png)], { type: "image/png" }), "a.png");
  body.set("bucket", row.bucket_name);
  return new Request("http://localhost/", {
    method: "POST",
    body,
    headers: { "content-length": "500" },
  });
}

it("stores WebP once across two sequential identical uploads", async () => {
  expect((await POST(await photo(), {})).status).toBe(201);
  expect(query.insert).toHaveBeenCalledWith(
    expect.objectContaining({
      sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
      storage_path: storage.upload.mock.calls[0]![0],
    }),
  );
  expect((await sharp(storage.upload.mock.calls[0]![1]).metadata()).format).toBe("webp");
  query.limit.mockResolvedValueOnce({ data: [row] });
  const result = await POST(await photo(), {});
  expect(await result.json()).toMatchObject({ data: { id, duplicate: { id } } });
  expect(storage.upload).toHaveBeenCalledTimes(1);
  expect(query.insert).toHaveBeenCalledTimes(1);
});

it("rolls back the file and hides insert details", async () => {
  query.single.mockResolvedValueOnce({ error: { message: "private detail" } });
  const result = await POST(await photo(), {});
  expect(result.status).toBe(500);
  expect(await result.text()).not.toContain("private detail");
  expect(storage.remove).toHaveBeenCalledWith([storage.upload.mock.calls[0]![0]]);
});

it.each([null, { id }])("checks for committed evidence before rollback (%j)", async (data) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  query.single.mockResolvedValueOnce({ error: { code: "42501", message: "permission denied" } });
  query.maybeSingle.mockResolvedValueOnce({ data, error: null });
  expect((await evidence(await photo(), { params: Promise.resolve({ id }) })).status).toBe(403);
  expect(storage.remove).not.toHaveBeenCalled();
  if (data) expect(adminRemove).not.toHaveBeenCalled();
  else expect(adminRemove).toHaveBeenCalledWith([storage.upload.mock.calls[0]![0]]);
});

it("refuses a photo used by a live album after one retry", async () => {
  const form = new FormData();
  form.set("id", id);
  query.not.mockResolvedValueOnce({ data: [] });
  query.single.mockResolvedValueOnce({ error: { code: "23503" } });
  query.single.mockResolvedValueOnce({ error: { code: "23503" } });
  expect(await deleteMedia(form)).toMatchObject({
    ok: false,
    error: expect.stringContaining("still used"),
  });
  expect(query.single).toHaveBeenCalledTimes(2);
  expect(query.in).not.toHaveBeenCalled();
  expect(storage.remove).not.toHaveBeenCalled();
});

it("deletes a photo used only by a soft-deleted album", async () => {
  const form = new FormData();
  form.set("id", id);
  query.single.mockResolvedValueOnce({ error: { code: "23503" } });
  query.not.mockResolvedValueOnce({ data: [{ id: other }] });
  expect((await deleteMedia(form)).ok).toBe(true);
  expect(query.select).toHaveBeenCalledWith("id, albums!album_media_album_id_fkey!inner(id)");
  expect(query.eq).toHaveBeenCalledWith("media_id", id);
  expect(query.not).toHaveBeenNthCalledWith(1, "albums.deleted_at", "is", null);
  expect(query.not).toHaveBeenNthCalledWith(2, "deleted_at", "is", null);
  expect(query.not).toHaveBeenNthCalledWith(3, "deleted_at", "is", null);
  expect(query.in).toHaveBeenCalledWith("id", [other]);
  expect(query.single).toHaveBeenCalledTimes(2);
  expect(storage.remove).toHaveBeenCalledWith([row.storage_path]);
});

it.each([true, false])(
  "passes completion %s, order, cover and location to save_post",
  async (completePublish) => {
    const result = await savePost({
      id,
      section: "upcoming-projects",
      projectStatus: "approved",
      titleEn: "Road",
      titleKn: "",
      descriptionEn: "Repaved",
      descriptionKn: "",
      locationEn: "Town",
      locationKn: "ನಗರ",
      publicationStatus: "draft",
      isFeatured: false,
      mediaIds: [other, id],
      coverId: id,
      tagIds: [],
      expectedUpdatedAt: "2026-12-24T00:00:00Z",
      completePublish,
    });
    expect(result.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "save_post",
      expect.objectContaining({
        p_complete_publish: completePublish,
        p_media_ids: [other, id],
        p_cover_id: id,
        p_description_en: "Repaved",
        p_location_en: "Town",
        p_location_kn: "ನಗರ",
      }),
    );
  },
);

it("requires a PDF to publish", async () => {
  const form = new FormData();
  form.set("id", id);
  form.set("status", "published");
  query.single.mockResolvedValueOnce({ data: { pdf_storage_path: null } });
  expect((await setPublicationStatus(form)).ok).toBe(false);
  expect(query.update).not.toHaveBeenCalled();
});

it("sends both public remarks to the status RPC", async () => {
  const form = new FormData();
  form.set("id", id);
  form.set("status", "resolved");
  form.set("remarks", "Done");
  form.set("remarks_kn", "ಮುಗಿದಿದೆ");
  expect((await updateStatus(form)).ok).toBe(true);
  expect(rpc).toHaveBeenCalledWith("update_complaint_status", {
    p_complaint_id: id,
    p_status: "resolved",
    p_public_remarks: "Done",
    p_public_remarks_kn: "ಮುಗಿದಿದೆ",
  });
});

it("returns the concurrent winner after retrying transient cleanup", async () => {
  query.limit.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [row] });
  query.single.mockResolvedValueOnce({ error: { code: "23505", message: "duplicate" } });
  storage.remove.mockRejectedValueOnce(new Error("offline"));
  const response = await POST(await photo(), {});
  expect(await response.json()).toMatchObject({ data: { duplicate: { id } } });
  expect(storage.remove).toHaveBeenCalledTimes(2);
  expect(storage.remove).toHaveBeenLastCalledWith([storage.upload.mock.calls[0]![0]]);
});
