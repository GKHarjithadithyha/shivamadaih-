import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field } from "@/components/admin/fields";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import type { Row } from "@/types/database";
import {
  deleteConstituencyStat,
  saveConstituencyProfile,
  saveConstituencyStat,
} from "@/modules/constituency/actions";
import { getConstituency } from "@/modules/constituency/queries";

export const metadata: Metadata = { title: "Constituency" };

function StatForm({ stat }: { stat?: Row<"constituency_stats"> }) {
  return (
    <ActionForm
      action={saveConstituencyStat}
      submitLabel={stat ? "Save figure" : "Add figure"}
      secondary
      resetOnSuccess={!stat}
    >
      {stat && <input type="hidden" name="id" value={stat.id} />}
      <BilingualField label="Label" name="label" values={stat} maxLength={150} />
      <div className="columns">
        <Field label="Value" name="value" required maxLength={100} defaultValue={stat?.value} />
        <Field
          label="Display order"
          name="display_order"
          type="number"
          defaultValue={stat?.display_order ?? 0}
        />
        <Field
          label="Source"
          name="source"
          required
          maxLength={300}
          defaultValue={stat?.source}
          hint="Where the figure was verified, for example the census or a department record."
        />
        <Field
          label="Verified on"
          name="verified_on"
          type="date"
          required
          defaultValue={stat?.verified_on}
        />
      </div>
      <label className="check">
        <input type="checkbox" name="is_public" defaultChecked={stat?.is_public ?? false} />
        Show on the website
      </label>
    </ActionForm>
  );
}

export default async function ConstituencyPage() {
  await requireStaffPage("cms:edit");
  const { profile, stats } = await getConstituency();

  return (
    <>
      <PageHeader
        title="Constituency"
        description="Information for the public Constituency page. Enter only verified facts."
      />
      <section className="card">
        <h2>Profile</h2>
        <ActionForm action={saveConstituencyProfile} submitLabel="Save profile">
          <BilingualField label="Constituency name" name="name" values={profile} maxLength={150} />
          <BilingualField
            label="Overview"
            name="overview"
            values={profile}
            rows={5}
            maxLength={10000}
          />
          <BilingualField
            label="Villages and wards"
            name="villages_wards"
            values={profile}
            rows={4}
            maxLength={10000}
          />
          <BilingualField
            label="Institutions"
            name="institutions"
            values={profile}
            rows={4}
            maxLength={10000}
          />
          <BilingualField
            label="Infrastructure"
            name="infrastructure"
            values={profile}
            rows={4}
            maxLength={10000}
          />
          <label className="check">
            <input type="checkbox" name="is_public" defaultChecked={profile?.is_public ?? false} />
            Show on the website
          </label>
        </ActionForm>
      </section>
      <section className="card">
        <h2>Verified figures</h2>
        <p className="muted">Each figure needs its source and the date it was checked.</p>
        {stats.length === 0 ? (
          <EmptyState title="No figures yet." />
        ) : (
          <ul className="rows">
            {stats.map((stat) => (
              <li key={stat.id} className="row">
                <div className="row-main">
                  <details>
                    <summary>
                      {stat.label_en}: {stat.value}{" "}
                      <Badge
                        value={stat.is_public ? "published" : "draft"}
                        label={stat.is_public ? "Public" : "Hidden"}
                      />
                    </summary>
                    <StatForm stat={stat} />
                    <ActionForm
                      action={deleteConstituencyStat}
                      danger
                      submitLabel="Delete figure"
                      confirm={{ title: "Delete this figure?", body: "It cannot be recovered." }}
                    >
                      <input type="hidden" name="id" value={stat.id} />
                    </ActionForm>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        )}
        <h3>Add a figure</h3>
        <StatForm />
      </section>
    </>
  );
}
