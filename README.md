<p align="center">
  <img src="./apps/web/public/assets/media/mofe_hotels_logo.svg" alt="Mofe Hotels logo" width="160" />
</p>

<h1 align="center">Mofe Hotels — Property Management System</h1>

## Overview

Mofe Hotels PMS is a property management system built for a single small-to-medium
hotel. It covers the day-to-day operational
loop of running a property: room availability and status, reservations, guest
records, room assignment, check-in/check-out, housekeeping and room-issue tracking,
and payments — all behind role-based staff access (owner, manager, front desk). **Staff is the
primary audience, and the staff-facing side is the intended main entrance to the
app.** Staff login is at **`/staff/login`**.

A guest-facing booking add-on at **`/guest`** lets visitors check availability and book by room tier
(the physical room is assigned at check-in).

This is currently a demo. It is not intended to hold real guest or
payment data; see [Technical Notes](#technical-notes) for what that would still
require.

## Demo / Try it out

The seeded accounts below let you log in as each role and see what that role can
see — this is the fastest way to inspect the RBAC model without setting anything up.

| Role | Email | Password |
| --- | --- | --- |
| Owner / superadmin | `superadmin@hotel.com` | `DEMO-ONLY-OWNER-2026` |
| Manager | `manager@hotel.com` | `DEMO-ONLY-MANAGER-2026` |
| Front desk | `frontdesk@hotel.com` | `DEMO-ONLY-FRONTDESK-2026` |

These are intentionally fake demo credentials, seeded for inspection in development
or staging only. The seed script refuses to run when `NODE_ENV=production`, and
these accounts should never be used against a production deployment. Logging in
demonstrates real application permissions, not a read-only sandbox — actions taken
while logged in can change seeded data.

## Tech Stack

- **API:** Node.js, Express, TypeScript — REST, modular monolith (no microservices)
- **Database:** PostgreSQL via Supabase
- **Frontend:** Next.js (App Router), Tailwind CSS, React Query, Recharts
- **Hosting:** Render (API), Vercel (web), Supabase (database)
- **Auth:** JWT access tokens + rotating refresh tokens, no third-party provider

## Architecture

- **Monorepo layout:** single root with `/apps/api` and `/apps/web` (no Turborepo,
  no shared `packages/` layer — shared types/validation live in `apps/api/src/shared/`)
- **Roles:** `owner`, `manager`, `front_desk` — invite-only onboarding, no
  self-registration. Workers and maintenance staff never get system accounts.
- **Tenancy:** single-tenant(V1); one hotel per deployment
- **Core domain:** users/roles/invites/sessions, guests, room types/rooms, room
  issues (maintenance/housekeeping), reservations (full status lifecycle from
  `pending_payment` through `checked_out`/`cancelled`/`no_show`), room allocations,
  payments
- **Availability & allocation:** availability is computed per room type per night
  against physical room count; room allocations use a Postgres exclusion constraint
  to guarantee no two active allocations overlap for the same physical room

Deeper schema and status-transition detail lives in `docs/SCHEMA.md` (if you're
replicating this or want the full entity design).

## Running Locally

1. Clone the repo and install dependencies: `pnpm install --frozen-lockfile`
2. Copy `.env.example` to `.env` in both `apps/api` and `apps/web`, and fill in a
   local Postgres/Supabase connection string and the other variables documented
   in [Technical Notes](#technical-notes).
3. Run migrations: `pnpm --filter @hotel-pms/api db:migrate`
4. Seed demo data (dev/staging only): `pnpm --filter @hotel-pms/api db:seed`
5. Start the API and web app: `pnpm dev`

## Technical Notes

Reference detail for anyone replicating or auditing this setup — not required
reading just to use the demo.

### Database TLS

The API enables TLS for detected Supabase URLs, `sslmode=require` URLs, and
non-local production database URLs. Certificate verification is enabled by default.
Supply `DATABASE_SSL_CA` if the provider requires a specific CA certificate; when
provided as an environment value, PEM line breaks may be represented as `\n`.
`DATABASE_SSL_REJECT_UNAUTHORIZED=false` is available only for local
development/test setups that need unverified TLS and should remain `true` for
staging/demo deployments.

### V1 tenant selection

V1 is single-tenant. Public API routes always use `DEFAULT_HOTEL_ID`; requests that
provide a different `x-hotel-id` are rejected. Do not rely on client-supplied
tenant headers to switch hotels.

### Database migrations

Migrations are not run by API startup. Build the API and run
`pnpm --filter @hotel-pms/api db:migrate` as a single explicit release step before
starting the new version. `/health` is a liveness check; `/health/ready` returns
503 when PostgreSQL is unavailable or the applied migration filenames do not
exactly match the version bundled with the API. Migrations are forward-only; use a
reviewed forward migration for rollbacks that require schema changes.

### Staff sessions

Staff access tokens last 15 minutes. Login also sets an `httpOnly` rotating
refresh-token cookie backed by a hashed token in the `sessions` table (30-day
expiry). The Next.js API routes refresh and retry API calls after an expired
access token. Logout deletes the session; changing a worker's role or status
deletes that worker's sessions, so the change takes effect immediately.

### Next.js request origin checks

Set `APP_ORIGIN` to the exact public origin of the web app (scheme and host,
optional port, no path). State-changing requests (`POST`, `PUT`, `PATCH`, and
`DELETE`) to `/api/proxy/*` and `POST` requests to `/api/auth/login`,
`/api/auth/logout`, and `/api/auth/refresh` must include a matching `Origin`
header or, if that header is absent, a matching `Referer`. `GET`/`HEAD` profile
reads are exempt. Production requests fail closed if `APP_ORIGIN` or both request
headers are missing.

### Demo database connections and backups

The API pool defaults to a minimum of 1 and maximum of 3 connections per process.
This supports up to two API replicas (6 pooled connections total) while leaving
four connections within the demo Supabase project's 10-connection budget for
migrations and other project use. Recalculate `DB_POOL_MIN`/`DB_POOL_MAX` whenever
replica count or the provider's limit changes; the combined pool and
administrative usage must stay at or below 10.

This demo relies on Supabase-managed backups available on the selected plan;
there is no separate backup/PITR service configured by this repository. Backup
retention and restore options depend on the Supabase plan and should be checked
in its dashboard. Take a database export before schema changes that affect demo
data. Do not treat this demo setup as a backup/retention commitment for real
guest or payment data.

### Guest booking and room assignment

The public booking flow selects a room tier, not a physical room; tier photos are
illustrative only. The physical room is allocated at check-in. The database
migration defines a GiST `tstzrange` exclusion constraint for active room
allocations, preventing overlapping assigned intervals for one room even if
application checks race.