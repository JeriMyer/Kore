@AGENTS.md

# Kore — rules for building in this repo

Kore is a multi-tenant operating system for Nigerian private schools. Read `docs/spec.md` before starting a feature; it is the product spec and design brief. The clickable prototype linked at the end of the spec is the reference for screens and flows.

## Non-negotiables

1. **Tenancy.** Every tenant-owned table has `school_id uuid not null` referencing `schools`. Child rows reference their parent with a composite foreign key `(parent_id, school_id)` so a row can never point across schools. Every table has row-level security enabled, with policies written in terms of the helpers in `supabase/migrations/*_helpers.sql` (`app.is_member`, `app.has_role`, …). No table ships without RLS and a test.
2. **The database is the security boundary.** The app talks to Supabase with the signed-in user's session; RLS decides what they can see. Never use the service-role key in code that runs for a user request. Service-role use is limited to scripts (seed) and future server-to-server webhooks, and must be marked with a comment saying why.
3. **Roles are per school.** A person's identity is their phone number (`auth.users`). Their roles live in `school_members` (one row per school and role). Never infer a role from anything else.
4. **Isolation tests are mandatory.** Any migration that adds or changes a table must extend `tests/db/*.test.ts` to prove: a member of School A cannot read or write School B's rows, and each role sees only what the spec allows. Run `npm run test:db`.
5. **Money is integers in kobo.** Store amounts as `bigint` kobo. Format with `formatNaira` from `src/lib/money.ts`. Never floats.
6. **Phone numbers are E.164.** Normalise with `normalisePhone` from `src/lib/phone.ts` before storing or comparing (`+2348031234567`).
7. **Audit what matters.** Changes to money, roles, students and school settings write to `audit_log` (a trigger does this for the tables that have one; new money tables must add it).
8. **Product name lives in one place.** Use `BRAND` from `src/lib/brand.ts`; never hard-code "Kore" in UI strings.

## Stack

- Next.js 16 (App Router, Turbopack, React 19). This version has breaking changes from older Next.js: request APIs (`cookies()`, `headers()`, `params`, `searchParams`) are async, and request interception lives in `src/proxy.ts` (not `middleware.ts`). Check `node_modules/next/dist/docs/` before using an API you are unsure of. Cache Components is deliberately off (`next.config.ts`): every page is rendered per user and school.
- Supabase: Postgres + Auth (phone OTP). Clients in `src/lib/supabase/` — `server.ts` for Server Components and Server Actions, `client.ts` for the browser, `proxy.ts` for session refresh.
- Tailwind CSS v4. Design tokens are in `src/app/globals.css` under `@theme`. Primitives live in `src/components/ui/`.
- Validation with Zod at every server boundary (Server Actions, route handlers).
- Tests: Vitest. Unit tests in `src/**/*.test.ts`; database tests in `tests/db/`, run against a real Postgres.

## Routing and tenancy in the app

- School portals live at `<slug>.getkore.co`. `src/proxy.ts` rewrites that host to `/s/<slug>/…`. In development and on preview URLs, use `/s/<slug>` directly.
- Everything under `src/app/s/[school]/` resolves the school from the slug and checks membership in `src/lib/tenant.ts` (`requireSchool`). Pages never trust the slug alone; RLS still applies.
- The school's brand colour is applied as the `--brand` CSS variable via `brandStyle()` from `src/lib/theme.ts`, which corrects colours that fail contrast.

## Design rules (from the spec, section 8)

- Paystack-like: white surfaces, navy ink (`--color-ink`), one accent (the school's brand colour), Inter, flat cards (radius ≤ 12px), tabular numbers for money and times.
- Semantic colours (`ok`, `warn`, `danger`) are for status only, and always paired with words.
- Plain language in UI copy: name things by what the user recognises. Buttons say exactly what happens; errors say what went wrong and how to fix it.
- No animation on high-frequency actions. Every empty state says what to do next.
- Only show navigation for modules that are built and switched on for the school. Never ship placeholder "coming soon" screens.

## Working conventions

- Plan before building a feature; build one numbered layer of `docs/spec.md` section 9 at a time.
- Migrations: `supabase/migrations/<timestamp>_<name>.sql`, forward-only, idempotent where practical.
- Before committing: `npm run lint && npm run typecheck && npm test && npm run test:db && npm run build`.
- Demo data: `npm run db:seed` loads the fictional St. Martha's school (Magodo, Lagos) used in the prototype.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app locally (needs `.env.local`, see `.env.example`) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit tests |
| `npm run test:db` | Applies all migrations to a throwaway local Postgres and runs isolation tests (`TEST_DATABASE_URL`, or a local `postgres` install) |
| `npm run db:seed` | Seeds the demo school into the database at `SEED_DATABASE_URL` |
