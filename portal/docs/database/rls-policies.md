# Access control

RLS is enabled on every table. All privileges are revoked first, then granted individually.

| Data                                   | Visitor (`anon`) | Content editor           | Complaint officer              | Super admin |
| -------------------------------------- | ---------------- | ------------------------ | ------------------------------ | ----------- |
| Published posts, tags, images          | read             | manage all, incl. drafts | none beyond signed-in defaults | manage      |
| Hero, about                            | read active      | manage                   | none                           | manage      |
| Publications                           | read published   | manage                   | none                           | manage      |
| Site settings                          | read             | read                     | read                           | manage      |
| Complaint categories                   | read active      | read                     | read                           | manage      |
| Departments                            | none             | none                     | read                           | manage      |
| Complaints and related                 | none             | none                     | assigned cases only            | all         |
| Unassigned queue (no personal details) | none             | none                     | read                           | read        |
| Staff, roles                           | none             | own profile              | own profile                    | manage      |
| Audit logs                             | none             | none                     | none                           | read        |

- Permission checks use `SECURITY DEFINER` helpers in `app_private` (not exposed by the API) with an empty `search_path`. This avoids recursive policies.
- Officers change `status` and `assigned_to` only through functions. Direct update is limited to category, priority, external reference, resolution notes, landmark and address.
- Notes and resolution evidence can be added, not edited. History, assignments and audit logs are append-only, including for `service_role`.
- Inactive profiles have no permissions.
- `service_role` bypasses RLS. Use it only in server code, after your own authorisation check.

## Confirmed rules

- Officers see only cases assigned to them. Unassigned cases appear in `get_unassigned_complaint_queue()` with number, category, department, status, priority and date only. Only the super admin can assign them.
- Closing from `under_review` requires `close_complaint()` with type `spam` or `duplicate` and a reason. A duplicate must point to an existing case that is not itself closed as spam or duplicate. Officers may close their own assigned cases; the super admin may close any.
- Citizens cannot reopen a case closed as spam or duplicate. Staff can.
- Only the super admin approves public stories and changes site settings, even if the permission is granted to another role.
- Any other user changing a story's text or photographs withdraws its approval and unpublishes it.

## Storage

| Bucket                                           | Visibility | Signed-in access                                               |
| ------------------------------------------------ | ---------- | -------------------------------------------------------------- |
| public-portfolio, profile-images, website-assets | public     | media managers add and remove                                  |
| original-photos                                  | private    | media managers                                                 |
| publications                                     | public     | publication managers add and remove                            |
| complaint-evidence                               | private    | read by staff with access to the case; uploads by backend only |
| resolution-evidence                              | private    | read and add by staff with access to the case                  |

Files in a public bucket are readable by anyone who has the URL, whether or not the post is published. No policy allows staff to overwrite a file. Files referenced by a live media row or publication cannot be removed. Evidence paths are `<complaint_id>/<file>`.

## Known limits

- An officer cannot list other officers (profiles are private), so assigning to a colleague needs an admin screen or a later function.
- Nothing prevents removing the last super admin; restore through the SQL Editor.
- Tag changes are not audited.
