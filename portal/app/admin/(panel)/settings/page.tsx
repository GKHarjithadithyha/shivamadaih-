import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field, SelectField } from "@/components/admin/fields";
import { ImageField } from "@/components/admin/image-field";
import { PageHeader } from "@/components/admin/ui";
import { LOCALE_LABELS, SUPPORTED_LOCALES } from "@/constants";
import { requireStaffPage } from "@/lib/auth/staff";
import { saveSiteSettings } from "@/modules/settings/actions";
import { getSiteContent } from "@/modules/settings/queries";
import { SOCIAL_NETWORKS } from "@/modules/settings/schema";

export const metadata: Metadata = { title: "Website settings" };

const NETWORK_LABELS = {
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
};

export default async function SettingsPage() {
  await requireStaffPage("settings:manage");
  const { settings, image } = await getSiteContent();
  const social = (settings?.social_links ?? {}) as Record<string, string>;

  return (
    <>
      <PageHeader
        title="Website settings"
        description="Name, header and footer logos, contact details and social links."
      />
      <section className="card">
        <ActionForm action={saveSiteSettings} submitLabel="Save website details">
          <BilingualField
            label="Website name"
            name="website_name"
            values={settings}
            maxLength={150}
          />
          <div className="columns">
            <ImageField
              label="Header logo"
              name="logo_media_id"
              bucket="website-assets"
              initial={image(settings?.logo_media_id)}
            />
            <ImageField
              label="Footer logo"
              name="footer_logo_media_id"
              bucket="website-assets"
              initial={image(settings?.footer_logo_media_id)}
            />
          </div>
          <BilingualField
            label="Office address"
            name="office_address"
            values={settings}
            rows={3}
            maxLength={500}
          />
          <BilingualField
            label="Office timings"
            name="office_timings"
            values={settings}
            maxLength={300}
          />
          <div className="columns">
            <Field
              label="Phone"
              name="contact_phone"
              type="tel"
              defaultValue={settings?.contact_phone}
            />
            <Field
              label="Email"
              name="contact_email"
              type="email"
              defaultValue={settings?.contact_email}
            />
          </div>
          <SelectField
            label="Default language"
            name="default_language"
            required
            defaultValue={settings?.default_language ?? "kn"}
            options={SUPPORTED_LOCALES.map((value) => ({ value, label: LOCALE_LABELS[value] }))}
          />
          <h3>Social links</h3>
          <div className="columns">
            {SOCIAL_NETWORKS.map((network) => (
              <Field
                key={network}
                label={NETWORK_LABELS[network]}
                name={network}
                type="url"
                placeholder="https://"
                maxLength={300}
                defaultValue={social[network]}
              />
            ))}
          </div>
        </ActionForm>
      </section>
    </>
  );
}
