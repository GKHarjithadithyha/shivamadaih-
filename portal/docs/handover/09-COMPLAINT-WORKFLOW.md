# Complaint workflow

## Intake

Open `/services#submit` or the Kannada equivalent. In guest mode no proof of phone ownership is collected. The server attempts an audit entry `complaint.mobile_unverified` and suppresses SMS. Never treat the supplied number as verified.

| Multipart field          | Rule                                                                              |
| ------------------------ | --------------------------------------------------------------------------------- |
| name, address            | Each required, trimmed, 1–200 characters                                          |
| phone                    | Ten digits starting with 6–9                                                      |
| categoryId, departmentId | Active category UUID required. Active department UUID optional                    |
| description              | 5–4,000 trimmed characters                                                        |
| landmark                 | Optional, up to 200 characters                                                    |
| latitude, longitude      | Both or neither. Latitude ±90, longitude ±180                                     |
| consent, website         | Consent must be the string `true`. Leave the hidden website field empty or absent |
| file                     | Optional single JPEG, PNG or WebP up to 10 MiB. Stored as private WebP            |

The server limits submissions to 60 per IP per hour and five per phone in 24 hours. The same phone, category and description can pass only once in ten minutes. See [all endpoint limits](07-API-DOCUMENTATION.md). The database assigns `RSM-YYYY-NNNNNN` using the Kolkata year and at least six counter digits. A photo failure can leave a saved complaint with `photoSaved=false`. Keep the reference and avoid resubmission.

## Private link

The browser builds `/services#track=<complaint-uuid>.<signature>` on the current origin and language path. The signature is HMAC-SHA256 over `guest:<complaint-uuid>` with the effective Supabase server secret. The browser posts the fragment token in the body. Anyone holding it can open that case and respond. Keep the entire link out of logs, tickets, screenshots and public chat.

The token has **no time expiry** while the signature and record remain valid. The HttpOnly, SameSite Strict `complaint_session` cookie lasts 15 minutes. Reopening the link creates another session. Changing `SUPABASE_SECRET_KEY` invalidates every link signed with the previous secret. The reference alone cannot restore guest access.

## Staff handling

Open Complaints and check the reference. Move it through Received, Under Review, Action Initiated, Action Taken and Resolved. No department or officer is needed. Super Admin handles every complaint. A complaint officer sees only cases already assigned to them, and the panel no longer has a screen that assigns cases. Set category and priority under Case details. Write public remarks in English and Kannada (up to 2,000 characters each). Save the external reference, resolution notes and private resolution photos before marking resolved.

| Current status | Allowed next statuses                                                     |
| -------------- | ------------------------------------------------------------------------- |
| received       | under_review                                                              |
| under_review   | forwarded, assigned, in_progress, action_taken, resolved, closed          |
| forwarded      | acknowledged, assigned, in_progress, action_taken, resolved, under_review |
| acknowledged   | assigned, in_progress, action_taken, resolved                             |
| assigned       | in_progress, action_taken, forwarded, resolved                            |
| in_progress    | assigned, forwarded, action_taken, resolved                               |
| action_taken   | resolved                                                                  |
| resolved       | closed, reopened                                                          |
| closed         | reopened                                                                  |
| reopened       | under_review, forwarded, assigned, in_progress, action_taken, resolved    |

Action Initiated is stored as `in_progress`. The statuses `forwarded`, `acknowledged` and `assigned` come from the earlier workflow. Older complaints keep them and can move to any later step, but the panel never offers them. Earlier internal notes and assignments stay in the database and are not shown.

Closing directly from review uses the spam or duplicate form with a reason. A duplicate needs the original reference. Citizen reopening excludes both special closures. Public stories require a resolved case, separate sanitised copy and approval before publication. Changing story attachments revokes approval.

## Citizen view

Tracking returns reference, status, department, external reference, dated public remarks, feedback and reopening eligibility. It excludes contact details, address, coordinates, original description and evidence, internal notes and staff identities. Resolution notes and 15-minute signed resolution photos appear only when resolved or ordinarily closed. Feedback is accepted on resolved or closed cases. Reopening needs a reason that goes into the public timeline. Keep it free of personal details.

In [OTP mode](16-OTP-FUTURE-INTEGRATION.md) submission requires a matching verified mobile session. A citizen can list their latest 50 cases and open a matching reference. Reference plus phone can also start case-specific verification. The current API still issues and accepts private links in this mode.
