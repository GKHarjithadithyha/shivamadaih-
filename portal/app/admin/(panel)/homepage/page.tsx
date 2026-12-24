import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField } from "@/components/admin/fields";
import { ImageField } from "@/components/admin/image-field";
import { PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import { saveAbout, saveHero } from "@/modules/settings/actions";
import { getSiteContent } from "@/modules/settings/queries";

export const metadata: Metadata = { title: "Homepage and About" };

export default async function HomepagePage() {
  await requireStaffPage("cms:edit");
  const { hero, about, image } = await getSiteContent();

  return (
    <>
      <PageHeader
        title="Homepage and About"
        description="Each section is saved separately. Leave a field empty to hide it."
      />

      <section className="card">
        <h2>Homepage banner</h2>
        <ActionForm key={hero?.id} action={saveHero} submitLabel="Save banner">
          {hero && <input type="hidden" name="id" value={hero.id} />}
          <BilingualField label="Heading" name="heading" values={hero} maxLength={200} />
          <BilingualField
            label="Description"
            name="description"
            values={hero}
            rows={3}
            maxLength={1000}
          />
          <ImageField
            label="Banner photograph"
            name="media_id"
            bucket="website-assets"
            initial={image(hero?.media_id)}
          />
          <BilingualField
            label="First button"
            name="primary_cta_label"
            values={hero}
            maxLength={60}
          />
          <BilingualField
            label="Second button"
            name="secondary_cta_label"
            values={hero}
            maxLength={60}
          />
          <label className="check">
            <input type="checkbox" name="is_active" defaultChecked={hero?.is_active ?? false} />
            Show on the website
          </label>
        </ActionForm>
      </section>

      <section className="card">
        <h2>About and profile photographs</h2>
        <ActionForm key={about?.id} action={saveAbout} submitLabel="Save profile">
          {about && <input type="hidden" name="id" value={about.id} />}
          <div className="columns">
            <ImageField
              label="Profile photograph"
              name="personal_media_id"
              bucket="profile-images"
              initial={image(about?.personal_media_id)}
            />
            <ImageField
              label="Son’s photograph"
              name="son_media_id"
              bucket="profile-images"
              initial={image(about?.son_media_id)}
            />
          </div>
          <BilingualField
            label="Biography"
            name="biography"
            values={about}
            rows={8}
            maxLength={20000}
          />
          <BilingualField
            label="Service journey"
            name="service_journey"
            values={about}
            rows={6}
            maxLength={20000}
          />
          <BilingualField label="Vision" name="vision" values={about} rows={4} maxLength={20000} />
          <label className="check">
            <input type="checkbox" name="is_active" defaultChecked={about?.is_active ?? false} />
            Show on the website
          </label>
        </ActionForm>
      </section>
    </>
  );
}
