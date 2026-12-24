# Architecture

Next.js 16 App Router and React 19 share one TypeScript application. Paths below start in `portal/`.

```text
app/[[...slug]]/   Public layout, metadata and page selection
app/admin/         Auth pages, callback and staff panel
app/api/v1/        HTTP handlers
components/site/   Public views, language labels and browser forms
components/admin/  Editors, shared controls and lists
modules/site/      Slug map, public queries and display types
modules/           Feature schemas, queries and server actions
lib/auth/          Session, active staff and permission checks
lib/supabase/      Clients and database error mapping
lib/storage/       Upload validation, paths and image conversion
lib/utils/         Action results, body limits and API responses
config/            Environment readers and app configuration
constants/         Roles, locales, media and complaint constants
types/             Database and application contracts
public/            Static assets served directly
supabase/          Migrations, inspection and SQL packages
scripts/           Verification, import and browser QA
tests/             Vitest suites and database stub
```

## Follow a request

1. Public pages use `modules/site/pages.ts` to map a slug and optional `/kn` prefix. Unknown or deeply nested slugs fail lookup. `next.config.mjs` redirects old `/ta` paths to English. `modules/site/queries.ts` loads the sections needed by the page. Components supply fixed interface copy. CMS columns ending in `_en` and `_kn` supply editable text. The selector in `modules/site/types.ts` falls back to the other language.
2. `proxy.ts` refreshes cookies on `/admin` paths and redirects signed-out visitors except login, forgot-password, callback and confirmation. Pages check active staff and permissions again. Actions and API handlers enforce access independently. Editors validate input, write through Supabase and revalidate affected views.
3. Browser forms for cases and files call [HTTP handlers](07-API-DOCUMENTATION.md). Server code validates bodies before storage or database work. Complaint tracking returns a restricted view.

## Choose the client in lib/supabase

- `public.ts` uses the public key without staff cookies. Public queries stay subject to anonymous grants and row-level security (RLS).
- `client.ts` handles browser Supabase access. `server.ts` carries the user's cookies for server rendering, staff queries and actions. RLS sees the signed-in user.
- `admin.ts` uses the server secret with elevated service-role access. It bypasses RLS. Keep it server-side and validate access first. Uses include complaint intake, tracking, invitations and upload cleanup. See [database controls](05-DATABASE-AND-SUPABASE.md).
