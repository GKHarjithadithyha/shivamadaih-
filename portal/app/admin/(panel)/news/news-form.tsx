import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field, SelectField } from "@/components/admin/fields";
import { ImageField } from "@/components/admin/image-field";
import { saveNews } from "@/modules/news/actions";
import type { getNews } from "@/modules/news/queries";

export const NEWS_CATEGORIES = [
  { value: "newspaper", label: "Newspaper" },
  { value: "press_release", label: "Press release" },
  { value: "announcement", label: "Announcement" },
  { value: "interview", label: "Interview" },
  { value: "video", label: "Video" },
  { value: "social_media", label: "Social media" },
] as const;

export function categoryLabel(value: string): string {
  return NEWS_CATEGORIES.find((item) => item.value === value)?.label ?? value;
}

export function NewsForm({ item }: { item: Awaited<ReturnType<typeof getNews>> }) {
  return (
    <ActionForm action={saveNews} submitLabel={item ? "Save changes" : "Save draft"}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="columns">
        <SelectField
          label="Category"
          name="category"
          required
          defaultValue={item?.category ?? "announcement"}
          options={NEWS_CATEGORIES}
        />
        <Field label="Date" name="news_date" type="date" required defaultValue={item?.news_date} />
      </div>
      <BilingualField label="Title" name="title" values={item} maxLength={200} />
      <BilingualField
        label="Description"
        name="description"
        values={item}
        rows={6}
        maxLength={20000}
      />
      <div className="columns">
        <Field
          label="Source name"
          name="source_name"
          maxLength={150}
          defaultValue={item?.source_name}
          hint="For example the newspaper or channel."
        />
        <Field
          label="Source link"
          name="source_url"
          type="url"
          placeholder="https://"
          maxLength={500}
          defaultValue={item?.source_url}
        />
      </div>
      <ImageField
        label="Cover photograph"
        name="cover_image_id"
        bucket="public-portfolio"
        initial={item?.cover ?? null}
      />
    </ActionForm>
  );
}
