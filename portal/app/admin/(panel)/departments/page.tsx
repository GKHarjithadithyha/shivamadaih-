import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field } from "@/components/admin/fields";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { requireStaffPage } from "@/lib/auth/staff";
import type { Row } from "@/types/database";
import { listDepartments } from "@/modules/complaints/queries";
import { saveDepartment } from "@/modules/settings/actions";

export const metadata: Metadata = { title: "Departments" };

function DepartmentForm({ department }: { department?: Row<"departments"> }) {
  return (
    <ActionForm
      action={saveDepartment}
      submitLabel={department ? "Save department" : "Add department"}
      secondary
      resetOnSuccess={!department}
    >
      {department && <input type="hidden" name="id" value={department.id} />}
      <BilingualField label="Name" name="name" values={department} maxLength={150} />
      <div className="columns">
        <Field
          label="Office contact"
          name="office_contact"
          maxLength={100}
          defaultValue={department?.office_contact}
        />
        <Field label="Email" name="email" type="email" defaultValue={department?.email} />
      </div>
      <Field
        label="Jurisdiction"
        name="jurisdiction"
        maxLength={300}
        defaultValue={department?.jurisdiction}
      />
      <label className="check">
        <input type="checkbox" name="is_active" defaultChecked={department?.is_active ?? true} />
        Available for new assignments
      </label>
    </ActionForm>
  );
}

export default async function DepartmentsPage() {
  await requireStaffPage("departments:manage");
  const departments = await listDepartments();

  return (
    <>
      <PageHeader
        title="Departments"
        description="Used when forwarding and assigning complaints. Mark a department as not in use to stop new assignments."
      />
      <section className="card">
        <h2>Add a department</h2>
        <DepartmentForm />
      </section>
      {departments.length === 0 ? (
        <EmptyState title="No departments yet." />
      ) : (
        <ul className="rows">
          {departments.map((department) => (
            <li key={department.id} className="row">
              <div className="row-main">
                <details>
                  <summary>
                    {department.name_en}
                    {department.name_kn && <span lang="kn"> / {department.name_kn}</span>}{" "}
                    {!department.is_active && <Badge value="archived" label="Not in use" />}
                  </summary>
                  <DepartmentForm department={department} />
                </details>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
