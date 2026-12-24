import type { Metadata } from "next";

import { ActionForm } from "@/components/admin/action-form";
import { Field, SelectField } from "@/components/admin/fields";
import { ROLE_LABELS } from "@/components/admin/navigation";
import { Badge, DateTime, EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { STAFF_ROLES } from "@/constants";
import { hasPermission } from "@/lib/auth/permissions";
import { requireStaffPage } from "@/lib/auth/staff";
import { pageParam } from "@/lib/utils/search-params";
import { inviteStaff, setStaffActive, setStaffRoles } from "@/modules/staff/actions";
import { listAudit, listStaff } from "@/modules/staff/queries";

export const metadata: Metadata = { title: "Staff" };

const ROLE_OPTIONS = STAFF_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));

export default async function StaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const staff = await requireStaffPage("users:manage");
  const page = pageParam(await searchParams);
  const canAudit = hasPermission(staff.roles, "audit:read");
  const [members, audit] = await Promise.all([listStaff(), canAudit ? listAudit({ page }) : null]);

  return (
    <>
      <PageHeader
        title="Staff"
        description="Invite office staff, change their roles or turn off their access. The last active super admin cannot be removed."
      />
      <section className="card">
        <h2>Invite a staff member</h2>
        <ActionForm action={inviteStaff} submitLabel="Send invitation" resetOnSuccess>
          <div className="columns">
            <Field label="Full name" name="full_name" required maxLength={150} />
            <Field label="Office email" name="email" type="email" required autoComplete="off" />
          </div>
          <SelectField label="Role" name="role" required empty="Choose" options={ROLE_OPTIONS} />
          <p className="hint">They receive an email link to set their own password.</p>
        </ActionForm>
      </section>
      {members.length === 0 ? (
        <EmptyState title="No staff yet." />
      ) : (
        <ul className="rows">
          {members.map((member) => (
            <li key={member.id} className="row">
              <div className="row-main">
                <p className="row-title">{member.full_name}</p>
                <p className="meta">
                  <span>{member.email}</span>
                  <Badge
                    value={member.is_active ? "published" : "archived"}
                    label={member.is_active ? "Active" : "Turned off"}
                  />
                  {member.last_sign_in_at && (
                    <span>
                      Last sign-in <DateTime value={member.last_sign_in_at} />
                    </span>
                  )}
                </p>
                {member.id !== staff.id && (
                  <details>
                    <summary>Roles and access</summary>
                    <ActionForm action={setStaffRoles} secondary submitLabel="Save roles">
                      <input type="hidden" name="id" value={member.id} />
                      {ROLE_OPTIONS.map((role) => (
                        <label key={role.value} className="check">
                          <input
                            type="checkbox"
                            name="role"
                            value={role.value}
                            defaultChecked={member.roles.includes(role.value)}
                          />
                          {role.label}
                        </label>
                      ))}
                    </ActionForm>
                    <ActionForm
                      action={setStaffActive}
                      danger={member.is_active}
                      secondary={!member.is_active}
                      submitLabel={member.is_active ? "Turn off access" : "Turn access back on"}
                      confirm={
                        member.is_active
                          ? {
                              title: `Turn off access for ${member.full_name}?`,
                              body: "They are signed out and cannot sign in until access is turned back on. Their records and history are kept.",
                            }
                          : undefined
                      }
                    >
                      <input type="hidden" name="id" value={member.id} />
                      <input
                        type="hidden"
                        name="active"
                        value={member.is_active ? "false" : "true"}
                      />
                    </ActionForm>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {audit && (
        <section className="card">
          <h2>Administrative history</h2>
          {audit.items.length === 0 ? (
            <EmptyState title="Nothing recorded yet." />
          ) : (
            <ul className="activity">
              {audit.items.map((entry) => (
                <li key={entry.id}>
                  <span>
                    {entry.actor_name ?? "System"}: {entry.action.replaceAll("_", " ")} (
                    {entry.entity_type.replaceAll("_", " ")})
                  </span>
                  <span className="muted">
                    <DateTime value={entry.created_at} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Pagination page={page} total={audit.total} params={{}} />
        </section>
      )}
    </>
  );
}
