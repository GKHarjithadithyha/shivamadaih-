# Backend Architecture Overview

Written at the start of the project and kept for background. The current description is in `../handover/04-ARCHITECTURE.md`.

This repository establishes the backend foundation for the **R. Shivamadaiah Digital Portfolio and Public Grievance Management System** using Next.js App Router Route Handlers, TypeScript strict mode, Zod validation, and Supabase.

## Layer Separation

1. **HTTP Transport (`app/api/v1/`)**
   - Thin Route Handlers grouped by domain surface: `public`, `admin`, `auth`, `complaints`, `media`, and `health`.
   - Responsible strictly for parsing requests, invoking validation schemas, delegating to `modules/*`, and formatting responses via `apiSuccess` / `withApiHandler`.

2. **Domain Modules (`modules/`)**
   - Isolated business logic and repository boundaries:
     `authentication`, `dashboard`, `cms`, `projects`, `media`, `complaints`, `departments`, `notifications`, `publications`, `settings`, and `audit`.
   - Each module is planned to separate database access (`repository.ts`), business rules (`service.ts`), and request/domain schemas (`schemas.ts`) once the database schema phase is implemented.

3. **Shared Infrastructure (`lib/`)**
   - `supabase/client.ts`: Browser client (`createBrowserClient`, public URL + publishable/anon key, RLS enforced).
   - `supabase/server.ts`: Server client (`server-only`, cookie-bound `createServerClient`, RLS enforced).
   - `supabase/admin.ts`: Privileged admin client (`server-only`, secret/service-role key, bypasses RLS — must only run after explicit authorization).
   - `auth/`: Session verification and multi-role permission checks (`super_admin`, `complaint_officer`, `content_editor`).
   - `validation/`: Pure Zod schemas for environment variables and domain primitives.
   - `storage/`: Magic-byte file validation (JPEG/PNG/WebP/PDF), EXIF-stripping Sharp WebP optimization, and safe object path builders.
   - `utils/`: Centralized `AppError` hierarchy, standardized API JSON response helpers, `nanoid` ID helpers, and `date-fns` date utilities.

4. **Configuration, Constants & Types (`config/`, `constants/`, `types/`)**
   - `config/public-env.ts` handles client-safe `NEXT_PUBLIC_*` reads.
   - `config/env.ts` is strictly `server-only` and validates the secret key and `APP_URL`. The app never reads `DATABASE_URL`; only the database scripts do.

## Supabase Setup Notes

- `supabase init` initialized local configuration (`supabase/config.jsonc`).
- No remote project changes, migrations, or seed records are applied during Phase 1.
