import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionForm } from "@/components/admin/action-form";
import { BilingualField, Field, SelectField } from "@/components/admin/fields";
import { PhotoUploader } from "@/components/admin/photo-uploader";
import { Badge, DateTime, PageHeader } from "@/components/admin/ui";
import { hasAnyRole } from "@/lib/auth/permissions";
import { requireStaffPage } from "@/lib/auth/staff";
import {
  addNote,
  approveStory,
  assignComplaint,
  closeComplaint,
  createStory,
  updateDetails,
  updateStatus,
} from "@/modules/complaints/actions";
import {
  getComplaint,
  listCategories,
  listDepartments,
  listOfficers,
} from "@/modules/complaints/queries";
import { nextStatuses, PRIORITIES, statusLabel } from "@/modules/complaints/workflow";

export const metadata: Metadata = { title: "Complaint" };

export default async function ComplaintPage({ params }: PageProps<"/admin/complaints/[id]">) {
  const staff = await requireStaffPage("complaints:read_assigned");
  const isAdmin = hasAnyRole(staff.roles, ["super_admin"]);
  const { id } = await params;
  const [complaint, categories, departments, officers] = await Promise.all([
    getComplaint(id),
    listCategories(),
    listDepartments(),
    isAdmin ? listOfficers() : [],
  ]);
  if (!complaint) notFound();

  const idInput = <input type="hidden" name="id" value={complaint.id} />;
  const statuses = nextStatuses(complaint);
  const finished = complaint.status === "resolved" || complaint.status === "closed";
  const author = (userId: string | null, profile: { full_name: string } | null) =>
    profile?.full_name ?? (userId === null ? "Citizen or system" : "Staff");
  const evidence = complaint.files.filter((file) => file.type === "complaint_evidence");
  const resolution = complaint.files.filter((file) => file.type === "resolution_evidence");

  const gallery = (files: typeof complaint.files, label: string) => (
    <ul className="private-files">
      {files.map((file, index) => (
        <li key={file.id}>
          {file.url === null ? (
            <span className="muted">File unavailable</span>
          ) : (
            <a href={file.url} target="_blank" rel="noreferrer">
              {file.isImage ? (
                <Image
                  src={file.url}
                  alt={`${label} ${index + 1}`}
                  fill
                  sizes="160px"
                  unoptimized
                />
              ) : (
                `${label} ${index + 1}`
              )}
            </a>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <PageHeader title={complaint.complaint_number}>
        <Badge value={complaint.status} />
        <Badge value={complaint.priority} label={`${complaint.priority} priority`} />
      </PageHeader>
      <div className="split">
        <div>
          <section className="card">
            <h2>Complaint</h2>
            <p className="prewrap">{complaint.description}</p>
            <dl className="details">
              <dt>Category</dt>
              <dd>{complaint.complaint_categories?.name_en}</dd>
              <dt>Received</dt>
              <dd>
                <DateTime value={complaint.created_at} />
              </dd>
              {complaint.landmark && (
                <>
                  <dt>Landmark</dt>
                  <dd>{complaint.landmark}</dd>
                </>
              )}
              {complaint.address && (
                <>
                  <dt>Address</dt>
                  <dd>{complaint.address}</dd>
                </>
              )}
              {complaint.latitude !== null && complaint.longitude !== null && (
                <>
                  <dt>Location</dt>
                  <dd>
                    {complaint.latitude}, {complaint.longitude}
                  </dd>
                </>
              )}
              {complaint.closure_type && (
                <>
                  <dt>Closed as</dt>
                  <dd>
                    {statusLabel(complaint.closure_type)}
                    {complaint.duplicate_of && (
                      <>
                        {" of "}
                        {complaint.duplicateNumber ? (
                          <Link href={`/admin/complaints/${complaint.duplicate_of}`}>
                            {complaint.duplicateNumber}
                          </Link>
                        ) : (
                          "another complaint"
                        )}
                      </>
                    )}
                    : {complaint.closure_reason}
                  </dd>
                </>
              )}
            </dl>
            <h3>Citizen (private)</h3>
            <dl className="details">
              <dt>Name</dt>
              <dd>{complaint.citizen_name}</dd>
              <dt>Mobile</dt>
              <dd>
                <a href={`tel:${complaint.phone}`}>{complaint.phone}</a>
                {complaint.mobileUnverified && <span className="muted"> (not verified)</span>}
              </dd>
            </dl>
            {evidence.length > 0 && (
              <>
                <h3>Attachments (private)</h3>
                {gallery(evidence, "Attachment")}
                <p className="hint">Links expire after 5 minutes. Reload the page for new ones.</p>
              </>
            )}
          </section>

          <section className="card">
            <h2>Timeline</h2>
            <ol className="timeline">
              {complaint.complaint_history.map((entry) => (
                <li key={entry.id}>
                  <strong>{statusLabel(entry.new_status)}</strong>
                  <p className="muted">
                    <DateTime value={entry.created_at} />,{" "}
                    {author(entry.changed_by, entry.profiles)}
                  </p>
                  {entry.public_remarks && <p className="prewrap">{entry.public_remarks}</p>}
                  {entry.public_remarks_kn && (
                    <p className="prewrap" lang="kn">
                      {entry.public_remarks_kn}
                    </p>
                  )}
                  {entry.internal_reason && (
                    <p className="prewrap">Internal reason: {entry.internal_reason}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>

          <section className="card">
            <h2>Internal remarks</h2>
            <p className="muted">Staff only. Citizens never see these.</p>
            <ul className="timeline">
              {complaint.complaint_notes.map((entry) => (
                <li key={entry.id}>
                  <p className="prewrap">{entry.note}</p>
                  <p className="muted">
                    <DateTime value={entry.created_at} />,{" "}
                    {author(entry.created_by, entry.profiles)}
                  </p>
                </li>
              ))}
            </ul>
            <ActionForm action={addNote} submitLabel="Add remark" secondary resetOnSuccess>
              {idInput}
              <Field label="New remark" name="note" rows={3} maxLength={4000} required />
            </ActionForm>
          </section>

          <section className="card">
            <h2>Resolution photographs</h2>
            <p className="muted">Private. They are never published automatically.</p>
            {gallery(resolution, "Resolution photograph")}
            <PhotoUploader url={`/api/v1/admin/complaints/${complaint.id}/photos`} />
          </section>

          {complaint.complaint_feedback.length > 0 && (
            <section className="card">
              <h2>Citizen feedback</h2>
              {complaint.complaint_feedback.map((entry) => (
                <p key={entry.id}>
                  <strong>{entry.rating} of 5.</strong> {entry.feedback}
                </p>
              ))}
            </section>
          )}
        </div>

        <div>
          {statuses.length > 0 && (
            <section className="card">
              <h2>Update status</h2>
              <ActionForm action={updateStatus} submitLabel="Update status" resetOnSuccess>
                {idInput}
                <SelectField
                  key={complaint.status}
                  label="New status"
                  name="status"
                  empty="Choose"
                  required
                  options={statuses.map((value) => ({ value, label: statusLabel(value) }))}
                />
                <Field
                  label="Message to the citizen (English)"
                  name="remarks"
                  rows={3}
                  maxLength={2000}
                  hint="Optional. The citizen sees this when tracking the complaint."
                />
                <Field
                  label="Message to the citizen (ಕನ್ನಡ)"
                  name="remarks_kn"
                  lang="kn"
                  rows={3}
                  maxLength={2000}
                />
              </ActionForm>
              {!complaint.department_id && !finished && (
                <p className="hint">Choose a department below before forwarding.</p>
              )}
            </section>
          )}

          <section className="card">
            <h2>Assignment</h2>
            <ActionForm
              key={`${complaint.department_id}-${complaint.assigned_to}`}
              action={assignComplaint}
              submitLabel="Save assignment"
            >
              {idInput}
              <SelectField
                label="Department"
                name="department"
                empty="None"
                defaultValue={complaint.department_id}
                options={departments
                  .filter((item) => item.is_active || item.id === complaint.department_id)
                  .map((item) => ({ value: item.id, label: item.name_en }))}
              />
              {isAdmin ? (
                <SelectField
                  label="Officer"
                  name="officer"
                  empty="None"
                  defaultValue={complaint.assigned_to}
                  options={officers.map((item) => ({ value: item.id, label: item.name }))}
                />
              ) : (
                <p className="hint">Only the super admin can change the officer.</p>
              )}
            </ActionForm>
            {isAdmin && departments.length === 0 && (
              <p className="hint">
                No departments yet. <Link href="/admin/departments">Add one</Link>.
              </p>
            )}
          </section>

          <section className="card">
            <h2>Case details</h2>
            <ActionForm action={updateDetails} submitLabel="Save details" secondary>
              {idInput}
              <SelectField
                label="Category"
                name="category"
                required
                defaultValue={complaint.category_id}
                options={categories.map((item) => ({ value: item.id, label: item.name_en }))}
              />
              <SelectField
                label="Priority"
                name="priority"
                required
                defaultValue={complaint.priority}
                options={PRIORITIES.map((value) => ({ value, label: statusLabel(value) }))}
              />
              <Field
                label="Department reference number"
                name="external_reference"
                maxLength={100}
                defaultValue={complaint.external_reference}
                hint="Visible to the citizen."
              />
              <Field
                label="Resolution note"
                name="resolution_notes"
                rows={4}
                maxLength={4000}
                defaultValue={complaint.resolution_notes}
                hint="Visible to the citizen."
              />
            </ActionForm>
          </section>

          {complaint.status === "under_review" && (
            <section className="card">
              <h2>Spam or duplicate</h2>
              <ActionForm
                action={closeComplaint}
                submitLabel="Close complaint"
                danger
                confirm={{
                  title: "Close this complaint?",
                  body: "It is closed without a resolution. The reason stays internal.",
                }}
              >
                {idInput}
                <SelectField
                  label="Close as"
                  name="type"
                  empty="Choose"
                  required
                  options={[
                    { value: "spam", label: "Spam" },
                    { value: "duplicate", label: "Duplicate" },
                  ]}
                />
                <Field
                  label="Original complaint number"
                  name="duplicate"
                  maxLength={30}
                  hint="For duplicates only, for example RSM-2026-000001."
                />
                <Field label="Internal reason" name="reason" rows={2} maxLength={2000} required />
              </ActionForm>
            </section>
          )}

          {(complaint.complaint_publications.length > 0 ||
            (finished && !complaint.closure_type)) && (
            <section className="card">
              <h2>Public story</h2>
              {complaint.complaint_publications.map((story) => (
                <div key={story.id} className="story">
                  <Badge
                    value={story.approved_at ? "published" : "draft"}
                    label={story.approved_at ? "Approved" : "Awaiting approval"}
                  />
                  {story.posts && (
                    <>
                      <h3>{story.posts.title_en}</h3>
                      {story.posts.title_kn && <h3 lang="kn">{story.posts.title_kn}</h3>}
                      <p className="prewrap">{story.posts.description_en}</p>
                      <p className="prewrap" lang="kn">
                        {story.posts.description_kn}
                      </p>
                      <Link href={`/admin/works/${story.post_id}`}>Edit text and photographs</Link>
                    </>
                  )}
                  {isAdmin && !story.approved_at && (
                    <ActionForm
                      action={approveStory}
                      submitLabel="Approve and publish"
                      confirm={{
                        title: "Publish this story?",
                        body: "It becomes visible to everyone. Check that the text and photographs contain no name, phone number, address or face of the citizen.",
                      }}
                    >
                      <input type="hidden" name="post" value={story.post_id} />
                    </ActionForm>
                  )}
                </div>
              ))}
              {complaint.complaint_publications.length === 0 && (
                <ActionForm action={createStory} submitLabel="Prepare story" secondary>
                  {idInput}
                  <p className="muted">
                    Write this for the public. Do not include the citizen’s name, phone number or
                    address. The super admin approves it before it is published.
                  </p>
                  <BilingualField label="Title" name="title" maxLength={200} />
                  <BilingualField
                    label="Description"
                    name="description"
                    rows={5}
                    maxLength={20000}
                  />
                </ActionForm>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
