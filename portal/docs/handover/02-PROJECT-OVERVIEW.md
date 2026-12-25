# Project overview

Residents browse office information, constituency figures, projects, events, photographs, news and a book in English or Kannada. They can submit an issue and follow the response privately. Staff maintain public content and handle cases in the same app.

The acceptance scope is a protected preview. Use `CITIZEN_OTP_REQUIRED=false`. [OTP and SMS](16-OTP-FUTURE-INTEGRATION.md) are deferred. At the last hosted check there were no published posts, albums, news or publications and no complaints. Empty collections are expected. A working layout alone cannot prove publishing works.

## Where to make changes

- For layout or translation changes, follow [the rendering flow](04-ARCHITECTURE.md).
- For office updates, use [the CMS](08-ADMIN-CMS-GUIDE.md) and [content inventory](10-CONTENT-AND-MEDIA-IMPORT.md).
- For case handling, follow [the complaint workflow](09-COMPLAINT-WORKFLOW.md). Keep evidence out of public media.
- For release decisions, use [known issues](11-KNOWN-ISSUES.md) and [acceptance owners](12-REMAINING-TASKS.md).

Root Python files belong to a private photo classifier. The portal does not use them. The retired `admin/` and `backend/` prototypes were removed; Git history has them.
