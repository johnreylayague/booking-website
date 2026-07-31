# Persist admin-role page grants in the seed

## Objective

Make the 17 page-related permissions just inserted into `auth_role_permission`
(roleId=1) persist across reseeds. Currently they live only in the DB — a fresh
`npx prisma db seed` would lose them.

## Current Behavior

The admin role (id 1, slug `admin`) currently holds these permission keys
(verified live via the mysql MCP):

```
users.*, bookings.*, reports.view, settings.*, customers.view,
profile.view, profile.update, admin.access, rbac.*,
pages.courts, pages.bookings, pages.availability, pages.rbac,
pages.*, pages.home, pages.admin, pages.admin.*,
pages.admin.availability, pages.admin.bookings, pages.admin.courts,
pages.admin.pages, pages.admin.rbac, pages.customer, pages.customer.*,
pages.customer.bookings, pages.customer.checkout, pages.staff
```

The seed file `lib/auth/permissions-seed.ts:151-179` only lists 10 keys for
the admin role (no page grants other than `pages.admin.*`). The 17 new page
permissions were inserted via direct SQL (`auth_role_permission` rows 53-69)
and are not represented in `ROLE_PERMISSION_KEYS.admin`, so a reseed will
not recreate them.

## Live page-row requirements (what admin pages actually need)

`page` table joined with `auth_permission` for the 7 admin pages:

| pathPattern | requiredPermissionKey |
| --- | --- |
| `/admin` | `admin.access` |
| `/admin/courts`, `/admin/courts/*` | `pages.courts` |
| `/admin/availability` | `pages.availability` |
| `/admin/bookings` | `pages.bookings` |
| `/admin/rbac`, `/admin/pages` | `pages.rbac` |

The seed at `prisma/seed.ts:154-172` writes these page rows pointing at
`pages.courts` / `pages.bookings` / `pages.availability` / `pages.rbac` —
NOT at `pages.admin.courts` etc. So admin needs the **4 short keys** to
access its own pages today. `pages.admin.*` (already in the seed) covers
zero live page rows right now, but is harmless to keep.

## Approach

Mirror the 17 SQL-inserted permission keys into
`ROLE_PERMISSION_KEYS.admin` so a reseed reproduces them. Concretely:

- Replace the admin role's single line `'pages.admin.*'` with a 17-entry
  block of page keys, matching the order they were inserted (id 26-43,
  skipping 33 which was already on role 1).

This is the most faithful to the user's "mirror what we just inserted"
intent. It is also strictly additive (`tx.rolePermission.createMany` uses
`skipDuplicates: true` at `prisma/seed.ts:122-125`), so a reseed is
idempotent.

### Why not the cleaner alternatives

| Alternative | Verdict |
| --- | --- |
| Replace `'pages.admin.*'` with `'pages.*'` (single top-level wildcard) | **Rejected.** With the multi-level wildcard at `lib/auth/permissions.ts:96-112`, `'pages.*'` would also satisfy `pages.customer.*` and `pages.staff`, leaking `/customer/*` and `/staff` into the admin sidebar. This was the original plan's design intent (`docs/superpowers/plans/add-page-permissions-plan.md:75-89`); the regression forced it to be replaced with `'pages.admin.*'` (`:192-204`). |
| Add only the 4 short keys (`pages.courts`, `pages.bookings`, `pages.availability`, `pages.rbac`) — minimum to unlock admin pages | **Cleaner, but contradicts the user's explicit ask.** The user enumerated IDs 26-43 and said "go and add it"; mirroring that exact set is the literal interpretation. The other 13 keys are redundant (covered by the 4 + `pages.admin.*` via the multi-level wildcard), but harmless and explicit. |
| Replace `pages.admin.*` with `pages.admin.courts`, `pages.admin.bookings`, `pages.admin.availability`, `pages.admin.rbac`, `pages.admin.pages` | **Already redundant.** All five are covered by the existing `pages.admin.*` wildcard. |
| Move page grants to a separate Group → Role assignment | **Out of scope.** The user's task is seed persistence, not RBAC restructure. |

### What the 17 keys add beyond the seed's current 10

| New key | Required by live page rows? | Redundant via existing wildcard? |
| --- | --- | --- |
| `pages.courts` (26) | ✅ `/admin/courts`, `/admin/courts/*` | No |
| `pages.bookings` (27) | ✅ `/admin/bookings` | No |
| `pages.availability` (28) | ✅ `/admin/availability` | No |
| `pages.rbac` (29) | ✅ `/admin/rbac`, `/admin/pages` | No |
| `pages.*` (30) | — | Covers `pages.courts`/`pages.bookings`/`pages.availability`/`pages.rbac` |
| `pages.home` (31) | — (Home is public in `page` rows — `/` has `admin.access` as the gate, see `prisma/seed.ts:154`) | Covered by `pages.*` |
| `pages.admin` (32) | — (`/admin` uses `admin.access`) | Covered by `pages.*` |
| `pages.admin.*` (33) | — (already in seed) | Covers all `pages.admin.<x>` |
| `pages.admin.availability` (34) | — | Covered by `pages.admin.*` |
| `pages.admin.bookings` (35) | — | Covered by `pages.admin.*` |
| `pages.admin.courts` (36) | — | Covered by `pages.admin.*` |
| `pages.admin.pages` (37) | — | Covered by `pages.admin.*` |
| `pages.admin.rbac` (38) | — | Covered by `pages.admin.*` |
| `pages.customer` (39) | — | Covered by `pages.*` |
| `pages.customer.*` (40) | — | Covered by `pages.*` |
| `pages.customer.bookings` (41) | — | Covered by `pages.*` |
| `pages.customer.checkout` (42) | — | Covered by `pages.*` |
| `pages.staff` (43) | — | Covered by `pages.*` |

Only the 4 short keys (`pages.courts`, `pages.bookings`, `pages.availability`,
`pages.rbac`) are strictly necessary. The other 13 are redundant but match
what was inserted via SQL.

## Affected Files

| File | Change | Why |
| --- | --- | --- |
| `lib/auth/permissions-seed.ts` | Expand the admin role's array in `ROLE_PERMISSION_KEYS` from 1 page key (`pages.admin.*`) to 17 page keys. Reorder for readability: keep the existing non-page entries, then add a `// page-access grants` block. | Make the seed reproducible — a `db seed` will recreate the same `auth_role_permission` rows. |

No other files change. The seed script at `prisma/seed.ts` already uses
`createMany` with `skipDuplicates: true` (`:122-125`), so existing rows are
preserved.

## Steps

- [ ] 1. Edit `lib/auth/permissions-seed.ts` to expand
       `ROLE_PERMISSION_KEYS.admin`. Drop the trailing `'pages.admin.*'`
       entry and append a `// page-access grants (admin needs each short
       key because live page rows point at pages.courts /
       pages.bookings / pages.availability / pages.rbac)` block listing
       all 17 keys in the order they appear in `PERMISSION_DEFINITIONS`.
- [ ] 2. Run `npx tsc --noEmit`. Expect: zero errors.
- [ ] 3. Run `npm run lint`. Expect: zero new issues.
- [ ] 4. Run the seed: `npx prisma db seed`. Expect: idempotent — no new
       `auth_role_permission` rows because all 17 are already present
       (skipDuplicates absorbs them).
- [ ] 5. Direct DB verification: `SELECT COUNT(*) FROM auth_role_permission
       WHERE roleId = 1` returns **27** (10 original + 17 page grants).
- [ ] 6. Confirm admin sidebar simulation (from
       `docs/superpowers/plans/add-page-permissions-plan.md:209-236`)
       still shows all 7 admin pages for the admin user.

## Risks

- **Reseed is idempotent but the new entries won't take effect if the
  admin role already has them.** That's the desired outcome — but it
  also means the seed change is a no-op against the current DB. The
  change's value is forward-only: future fresh databases (CI, new dev
  machines) get the grants without a manual SQL step.
- **A new contributor might think the 17-key block is required** when
  only 4 are. Document the comment block at the top of the page-grants
  list to clarify "live page rows reference these short keys; the rest
  are defense-in-depth for future page rows."
- **The original plan (`docs/superpowers/plans/add-page-permissions-plan.md`)
  was deliberately scoped to "no role-grant changes"** and was later
  amended to give admin `pages.admin.*` (`:192-204`). This plan goes a
  step further (mirroring the 17 SQL inserts). If the project later
  decides admin shouldn't have `pages.customer.*` etc., this seed will
  re-grant them — note in the migration commit message that the
  sidebar-leak tradeoff applies if a future author adds `pages.<x>` keys
  at the second level (e.g. `pages.bookings` is currently there; future
  additions would also be covered).

## Verification Strategy

1. `npx tsc --noEmit` exits 0.
2. `npm run lint` exits 0.
3. `npx prisma db seed` completes without error; no new
   `auth_role_permission` rows (skipDuplicates absorbs them).
4. `SELECT COUNT(*) FROM auth_role_permission WHERE roleId = 1` = 27.
5. Manual verification: drop one of the 17 grants (e.g. delete
   `auth_role_permission` row where roleId=1 and permissionId=26),
   re-run `npx prisma db seed`, confirm the row is back.

## Deviations

(empty until implementation begins)