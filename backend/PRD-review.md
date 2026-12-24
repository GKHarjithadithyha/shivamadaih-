# Portfolio review

Compared R_Shivamadaiah_PRD.md and R_Shivamadaiah_UI_UX_PRD.md with the local Next.js apps. The existing public page order, visual styling, bilingual biography, video and photo strips remain in place.

| PRD area | Local implementation and exceptions |
| --- | --- |
| P01–P09 | Hero, navigation, portfolios, citizen actions, book availability and contact fields. About stays on its own page. Office access stays off the public site. Unapproved or unavailable material stays hidden. |
| P10–P12 | Tag filters on tagged posts, detail view, return to list, load more, retry and empty states. Photo-only albums retain their current galleries. Book navigation opens the publication page even when no PDF is available. |
| C01–C04 | Issue selection, manual location or optional GPS, camera and file input, review, consent, receipt, copy and tracking. The local preview accepts sample data only. |
| C05–C07 | Verification, office ID, current status, dated timeline, department references, resolution evidence, confirmation, feedback and reopening. Local verification uses demo codes. Live messages require a configured provider. |
| A01–A04 | Separate sign-in and dashboard, phone and desktop profile content previews, portfolio filtering. Single administrator takes precedence over the proposed multiple roles. No registration or invitations. Account recovery needs production setup. |
| A05–A07 | Shared editor, cover and order, tags, bilingual previews, controlled publication, completion choices, media library and bilingual photo locations. Preview sizes approximate content flow. |
| A08–A12 | Private cases, routing, notes, history, separate story review, departments, book and site settings. No automatic publication on resolution. |

## Local checks

Start each folder with npm run dev on the same workstation. Public runs on 127.0.0.1 port 3000 and admin on 3001. Local admin uses the password in the ignored admin environment and a short-lived code in admin/.local/code.txt. This is a development simulation. Run node backend/test.cjs with both preview servers active and Chrome installed. The test creates and removes temporary local records and requests its own local login code.

## Remaining production work

- Verify the official designation, office jurisdiction, office contact information, approved logo and family portrait, venue labels, department directory and notification channels. Keep the manuscript private until reviewed and a final PDF is approved.
- Configure separate environments and deploy both sites independently. Keep the public server's privileged database credential server-only. Never prefix any secret with NEXT_PUBLIC_.
- Review and apply schema.sql and admin.sql to the same Supabase project. Disable registration, provision one verified TOTP account, and set its UUID in portal_owner and ADMIN_USER_ID. Test authentication, password recovery, database policies, private media, message delivery and publishing in staging before release.
- The local previews and automated tests do not establish live production readiness. The editable design handoff and manuscript still need editorial and design sign-off.

