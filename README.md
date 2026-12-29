# Kore
Kore is a white-label school management app for Nigerian private schools. It connects admins, teachers and parents in one place, from fee billing and payment to attendance and the term calendar.

The operating system for Nigerian private schools: one place for the proprietor, bursar, teachers, gate and parents. Multi-tenant (one database, every school isolated by row-level security), phone-number sign-in, and the school's own colour on every screen.

- **Product spec and design brief:** [`docs/spec.md`](docs/spec.md)
- **Rules for building in this repo:** [`CLAUDE.md`](CLAUDE.md)

## What's built (layer 1 of the spec)

- Phone OTP sign-in. Invited staff and parents are linked to their school the first time they sign in.
- Create a school (proprietor), with its own web address `<slug>.getkore.co`.
- Students: directory, search, profile, add, edit, CSV roster import with preview, parents and pickup adults.
- Classes and sections, class teachers.
- Staff invites, roles, suspend, cancel.
- School settings: colour (auto-corrected for contrast), cut-off time, quiet hours, SMS sender name, modules.
- Role-aware views: proprietor and admins see the whole school, teachers see only their class, the gate sees every child read-only, and parents see only their own children (and can authorise pickup adults).
- Audit log of every change to students, staff, settings.

## Run it locally

Requires Node 20.9+ and a Supabase project (or the Supabase CLI).

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:3000
```

Database: apply `supabase/migrations/*.sql` in order (Supabase SQL editor, or `supabase db push`). In Supabase → Authentication → Providers, enable **Phone** with an SMS provider (Termii or Twilio), or add test phone numbers with fixed codes while you build.

Demo school: `SEED_DATABASE_URL=… npm run db:seed` loads St. Martha's, Magodo (about 214 students). Sign in as `+2348000000001` (proprietor), `…0002` (bursar), `…0003` (JSS 2 teacher), `…0004` (gate) or `+2348035412244` (parent), or set the `SEED_*_PHONE` variables to your own numbers.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run build
```

`npm run test:db` applies every migration to a throwaway Postgres and proves that one school can never read or write another school's data, and that each role sees only what it should.

## Deploy

Import the repo in Vercel, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_ROOT_DOMAIN`, and deploy. School portals work at `/s/<slug>` on any URL. For `<slug>.getkore.co`, add the domain and a wildcard `*.getkore.co` in Vercel.
