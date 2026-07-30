# Prisma Court Seed Restoration Design

## Problem

The previous `prisma/seed.ts` populated sport types, venues, courts, operating hours, a sample test user, and reviews. Commit `c4ca819 feat: replace seed.ts with full RBAC seed (permissions, roles, groups, users)` rewrote that file in one sweep, leaving only the RBAC tables seeded. Running `npx prisma db seed` no longer creates the catalog records the application depends on, so a fresh development database shows an empty courts list even though the `Court`, `SportType`, `Venue`, `OperatingHours`, and `Review` models exist in `prisma/schema.prisma:18-124`.

## Decision

Add a dedicated catalog seed script at `prisma/court-seed.ts` that the user runs independently with `npx tsx prisma/court-seed.ts` after `npx prisma db seed`. The two seeds remain fully decoupled; the RBAC seed stays unchanged.

A Prisma `migrations.seed` field accepts only one command, so chaining both scripts in a single `npx prisma db seed` invocation would require introducing a wrapper script. Keeping the seeds independent avoids that complexity and matches the way the project already separates scripts (RBAC seed, migration scripts, future fixture scripts).

## Scope

Add:

- `prisma/court-seed.ts` — standalone TypeScript script using the same MariaDB adapter and `PrismaClient` pattern as `prisma/seed.ts:1-22`.

Do not modify:

- `prisma/seed.ts`
- `prisma.config.ts`
- `prisma/schema.prisma`
- `lib/auth/permissions-seed.ts`
- Generated Prisma client files
- Migrations
- Dependencies

## Catalog and Sample Data

The script recreates the original record set in stable, deterministic order:

1. **Sport types** — Basketball, Tennis, Volleyball, Badminton (the same four names the previous seed used).
2. **Venues** — Downtown Sports Complex, Community Sports Center (the same two venues the previous seed used, with their original addresses and coordinates).
3. **Courts** — six records spanning the sport types and venues, with the same names, descriptions, prices, amenities, and rules the previous seed defined.
4. **Operating hours** — every court receives seven records (one per weekday) with the standard 08:00–20:00 or 06:00–22:00 window already used elsewhere in the project.
5. **Sample test user** — the `user-1` record is only created if it does not already exist; it is not recreated when an admin user of the same email already exists.
6. **Reviews** — five sample reviews on courts 1–4, attributed to the `user-1` test user.

## Architecture and Execution Flow

```text
npx tsx prisma/court-seed.ts
  -> validate DB environment variables
  -> open one Prisma transaction with timeout: 30000 ms
       -> upsert each sport type by name
       -> upsert each venue by name+address
       -> upsert each court by deterministic uuid
       -> upsert operating hours per (courtId, dayOfWeek)
       -> create user-1 test user if missing
       -> upsert each review by (courtId, userId, comment)
  -> transaction commits
  -> prisma.$disconnect in finally
```

Each catalog record is identified by a stable natural key (sport type `name`, venue `name + address`, court deterministic `uuid`, operating hours composite `(courtId, dayOfWeek)`, review `(courtId, userId, comment)`) so re-runs are idempotent.

## Components

### MariaDB adapter and Prisma client

Reuse the validation block and adapter setup from `prisma/seed.ts:6-22` so the new script fails fast with the same explicit error message when environment variables are missing.

### Catalog upserts

`tx.sportType.upsert`, `tx.venue.upsert`, `tx.court.upsert`, `tx.operatingHours.upsert`, and `tx.review.upsert` all use the `skipDuplicates`-equivalent pattern (update existing or create new) and rely on the schema’s unique constraints.

### Transaction budget

Pass `{ timeout: 30000 }` to `prisma.$transaction` so the catalog upserts never expire, matching the safety margin already used in `prisma/seed.ts:205`.

## Error Handling

No new error-handling patterns are introduced:

- Missing environment variables throw the same explicit `Missing required env vars: ...` error used by the existing seed.
- Transaction failures continue to flow through `main().catch(...)` and exit with code 1.
- `prisma.$disconnect()` runs in `finally` so the client is always released.

The script is idempotent: re-running it leaves existing records untouched and only inserts the records that do not yet exist.

## Verification

1. Focused lint and static checks for the new file pass.
2. Running `npx tsx prisma/court-seed.ts` against an empty database populates four sport types, two venues, six courts, 42 operating hours, the `user-1` test user, and five reviews.
3. Running `npx tsx prisma/court-seed.ts` a second time exits successfully without creating duplicates.
4. The application’s courts list renders the seeded records.
5. `npx prisma db seed` still runs the RBAC seed without regression.

## Files

- Create: `prisma/court-seed.ts` — new standalone seed script.
- Reference: `prisma/seed.ts:1-22` — adapter and client initialization pattern to mirror.
- Reference: `prisma/schema.prisma:18-124` — schema definitions for the seeded tables.
- No other files change.
