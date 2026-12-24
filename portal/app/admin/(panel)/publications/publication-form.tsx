import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field, SelectField } from "@/components/admin/fields";
import { ImageField } from "@/components/admin/image-field";
import { savePublication } from "@/modules/publications/actions";
import type { getPublication } from "@/modules/publications/queries";

export function PublicationForm({ item }: { item: Awaited<ReturnType<typeof getPublication>> }) {
  return (
    <ActionForm action={savePublication} submitLabel={item ? "Save changes" : "Save draft"}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <BilingualField label="Title" name="title" values={item} maxLength={200} />
      <BilingualField label="Author" name="author" values={item} maxLength={200} />
      <BilingualField label="Summary" name="description" values={item} rows={5} maxLength={5000} />
      <div className="columns">
        <SelectField
          label="Language of the book"
          name="language"
          required
          defaultValue={item?.language ?? "kn"}
          options={[
            { value: "kn", label: "Kannada" },
            { value: "en", label: "English" },
          ]}
        />
        <Field
          label="Published on"
          name="published_on"
          type="date"
          defaultValue={item?.published_on}
        />
      </div>
      <ImageField
        label="Cover photograph"
        name="cover_media_id"
        bucket="public-portfolio"
        initial={item?.cover ?? null}
      />
      <label className="check">
        <input
          type="checkbox"
          name="allow_download"
          defaultChecked={item?.allow_download ?? true}
        />
        Visitors may download the PDF
      </label>
    </ActionForm>
  );
}
