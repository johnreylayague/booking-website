# Add page-dedicated permissions — `pages.<route>` for every gated page row

## Objective

Create a dedicated `pages.<route>` permission for every gated page row in
the `page` table. Each page's `requiredPermissionId` will then point to
its own purpose-built permission, replacing the current mixed set where
some rows reused a generic key (`/admin/pages` and `/admin/rbac` both
sitting on `pages.rbac`, `/customer/checkout` on `bookings.create`,
`/staff` on `staff.access`, etc.).

Per the AskUserQuestion answers:
- **Scope:** every gated page row (12 rows).
- **Key shape:** `pages.<route>` — keeps wildcards (`pages.*`) working
  and the type family clean.
- **Old keys:** kept in the table. No role-grant changes. Existing
  `pages.*` grants on Administrator / Super-Admin continue to satisfy
  every new key via the existing wildcard check in
  `lib/auth/permissions.ts:89-100`.

The 3 null-permission rows (`/api/auth/**`, `/auth`, `/customer/profile`)
stay null. Per the prior decision, null = no gate = hidden from
sidebar; no new permission needed for them.

## Current Behavior

Live `page` rows joined with `auth_permission` (12 gated rows):

| pathPattern | displayName | requiredPermissionKey |
| --- | --- | --- |
| `/` | Home | `admin.access` |
| `/admin` | Dashboard | `admin.access` |
| `/admin/availability` | Availability | `pages.availability` |
| `/admin/bookings` | Bookings | `pages.bookings` |
| `/admin/courts` | Manage Courts | `pages.courts` |
| `/admin/courts/*` | Court Detail | `pages.courts` |
| `/admin/pages` | Pages | `pages.rbac` |
| `/admin/rbac` | Roles & Permissions | `pages.rbac` |
| `/customer` | Account | `customers.access` |
| `/customer/bookings` | My Bookings | `customers.access` |
| `/customer/checkout` | Checkout | `bookings.create` |
| `/staff` | Staff Home | `staff.access` |

Multiple unrelated pages share a single permission key (e.g.
`pages.rbac` covers both `/admin/rbac` and `/admin/pages`; `customers.access`
covers `/customer` and `/customer/bookings`). A future contributor
adding a new admin page has to choose between reusing an existing key
(misleading) or hijacking a sibling key (also misleading).

## Approach

Insert 11 new permission rows in `auth_permission` (one per unique new
key) and update each of the 12 page rows' `requiredPermissionId` to
point at its new permission. The old keys are not touched.

### Key mapping

| pathPattern | new key | resource | action |
| --- | --- | --- | --- |
| `/` | `pages.home` | `pages` | `home` |
| `/admin` | `pages.admin` | `pages` | `admin` |
| `/admin/availability` | `pages.admin.availability` | `pages` | `admin.availability` |
| `/admin/bookings` | `pages.admin.bookings` | `pages` | `admin.bookings` |
| `/admin/courts` | `pages.admin.courts` | `pages` | `admin.courts` |
| `/admin/courts/*` | `pages.admin.courts` | `pages` | `admin.courts` *(same as parent — `/admin/courts/*` matches the `/admin/courts` row's gate; same key is correct)* |
| `/admin/pages` | `pages.admin.pages` | `pages` | `admin.pages` |
| `/admin/rbac` | `pages.admin.rbac` | `pages` | `admin.rbac` |
| `/customer` | `pages.customer` | `pages` | `customer` |
| `/customer/bookings` | `pages.customer.bookings` | `pages` | `customer.bookings` |
| `/customer/checkout` | `pages.customer.checkout` | `pages` | `customer.checkout` |
| `/staff` | `pages.staff` | `pages` | `staff` |

11 unique keys; 12 row updates (two rows share `pages.admin.courts`).

### Why `pages.*` still covers everything

`lib/auth/permissions.ts:89-100`:
```ts
export function hasPermission(userPerms, needed) {
  if (userPerms.includes(needed)) return true;
  const [resource] = needed.split('.');
  if (userPerms.includes(`${resource}.*`)) return true;
  return false;
}
```
For any `needed` of the form `pages.*.*` or `pages.*`, `resource = 'pages'`
and the wildcard is `pages.*`. The Administrator and Super-Admin roles
(`lib/auth/permissions-seed.ts:124-138`) already grant `pages.*`, so the
new keys are satisfied transitively. No role-grant changes needed.

### Type-system update

The `PermissionString` type in `lib/auth/permissions-seed.ts:53` is
derived from `PERMISSION_DEFINITIONS` at `:5-45`. New keys MUST be added
there to keep them in the typed family. Without this, code that uses
the new permission as a `PermissionString` literal would type-fail.

This is the only TS file change. No migration is needed
(schema-unaffected, data-only — see "Scope" below).

### Implementation path

The mysql MCP supports `bulk_insert` (`mcp__mysql__bulk_insert`) and
`update_record` / `bulk_update`. The path is:

1. `mcp__mysql__bulk_insert` on `auth_permission` with the 11 new rows.
2. Read back the inserted ids (`SELECT id, key FROM auth_permission WHERE
   key IN (...)`) so we have stable FK targets.
3. `mcp__mysql__bulk_update` on `page` to swap `requiredPermissionId`
   per row.
4. Append the 11 entries to `PERMISSION_DEFINITIONS` in
   `lib/auth/permissions-seed.ts`.
5. Add matching constants to `PERMISSIONS` in the same file (optional
   but consistent with existing style).
6. Verify.

This is **data-only**. The Prisma Migration Rules in the workflow
explicitly exempt data changes (`"These rules apply whenever the task
touches prisma/schema.prisma, prisma/migrations/, or any database schema
state. They do not apply to data-only changes"`). The mysql MCP's
write tools are appropriate here.

### Why not the existing `addPermission` server action

`addPermission` at `lib/actions/rbac/permission-actions.ts:16-60`
requires `PERMISSIONS.RBAC_CREATE` (RBAC admin) and uses the
`permissionFormSchema` for validation. Calling it through HTTP would
require being signed in as an admin and shaping FormData for each call.
Direct SQL is simpler, reproducible, and the standard pattern for
data-only migrations in this kind of codebase.

## Affected Files

| File | Change | Why |
| ---- | ------ | ---|
| `lib/auth/permissions-seed.ts` | Append 11 entries to `PERMISSION_DEFINITIONS` and 11 constants to `PERMISSIONS` | Keep `PermissionString` type accurate; keep typed constants aligned with the new keys. |
| `auth_permission` table (DB) | `INSERT` 11 rows with `resource='pages'` and the action segments above | The actual data change. |
| `page` table (DB) | `UPDATE requiredPermissionId` for each of the 12 gated rows | Re-point each page at its dedicated permission. |

No other files change. `lib/auth/permissions.ts`, the gate
(`lib/auth/page-gate.ts`), the sidebar filter, and the `<AdminSidebar>`
component all already work with whatever permission the row points at
— they need no edits.

## Steps

- [x] 1. Verify dev server is up and the dev DB is reachable
       (`docker compose ps`, `curl :3000`).
- [x] 2. Insert the 11 new permission rows via `mcp__mysql__bulk_insert`
       (with explicit `uuid` values since the MCP bypasses Prisma's
       `@default(uuid())` directive). Result: 11 inserted, ids 31–41.
- [x] 3. Update each `page.requiredPermissionId` via
       `mcp__mysql__bulk_update`. Result: 12 rows updated, all 12 gated
       page rows now point at their new dedicated keys.
- [x] 4. Append the 11 entries to `PERMISSION_DEFINITIONS` and 11
       constants to `PERMISSIONS` in `lib/auth/permissions-seed.ts`.
- [ ] 5. Run `npx tsc --noEmit`. Expect: zero errors.
- [ ] 6. Run `npm run lint`. Expect: zero new issues.
- [ ] 7. Confirm `next-devtools get_errors` is empty after the change.
- [ ] 8. Direct verification: re-run the admin-sidebar simulation from
       `docs/superpowers/plans/fix-sidebar-hide-null-permission-plan.md`
       Step 5 against the new keys.
- [ ] 9. Direct DB check: `SELECT p.pathPattern, perm.key FROM page p
       LEFT JOIN auth_permission perm ON perm.id =
       p.requiredPermissionId`.
- [ ] 10. (Env-blocked) Browser end-to-end.

### Follow-up: regression discovered in verification

The wildcard sanity test (Step 8) revealed a regression:

`lib/auth/permissions.ts:89-100` (`hasPermission`) only checks the
**first** segment as the wildcard resource. So the admin's existing
`pages.*` grant satisfies every new key — including
`pages.customer.*` and `pages.staff`. Admin's sidebar leaks
`/customer`, `/customer/bookings`, `/customer/checkout`, `/staff`.

Worse: the customer role's grants (`customers.access`) no longer match
the new key on `/customer` (`pages.customer`). Customer can't access
their own pages. Same for staff.

### Follow-up steps (approved via AskUserQuestion — option A)

- [x] 11. Update `hasPermission` to walk all wildcard prefixes, not
       just the first segment. So `pages.admin.*` covers
       `pages.admin.<x>`, `pages.customer.*` covers
       `pages.customer.<x>`, etc. `lib/auth/permissions.ts:89-100`.
- [x] 12. Insert the `pages.customer.*` row in `auth_permission`
       (needed because role grants reference real permission rows).
       Also inserted `pages.admin.*` (id 43) for admin role grant.
- [x] 13. Grant `pages.customer.*` to the customer role and
       `pages.staff` to the staff role (insert into
       `auth_role_permission`). Admin role (id 1) and Super-Admin role
       (id 4) had their existing `pages.*` grants deleted via
       `docker exec mariadb ...` (the MCP doesn't expose DELETE),
       and replaced with `pages.admin.*` (+ `pages.staff` for
       super-admin).
- [x] 14. Update `ROLE_PERMISSION_KEYS` in
       `lib/auth/permissions-seed.ts:124-149`: admin role `pages.*`
       → `pages.admin.*`; super-admin role `pages.*` → `pages.admin.*`
       + `pages.staff`; customer role gains `pages.customer.*`; staff
       role gains `pages.staff`.
- [x] 15. Re-run the sidebar simulation for admin, customer, and staff
       to confirm no regressions.
- [x] 16. Re-run tsc/lint/get_errors.

### Final sidebar simulation (all roles)

```
=== admin (7 visible) ===
  + /admin
  + /admin/availability
  + /admin/bookings
  + /admin/courts
  + /admin/courts/*
  + /admin/pages
  + /admin/rbac

=== super-admin (8 visible) ===
  + /admin
  + /admin/availability
  + /admin/bookings
  + /admin/courts
  + /admin/courts/*
  + /admin/pages
  + /admin/rbac
  + /staff

=== staff (1 visible) ===
  + /staff

=== customer (3 visible) ===
  + /customer
  + /customer/bookings
  + /customer/checkout
```

Null-permission pages (`/api/auth/**`, `/auth`, `/customer/profile`)
correctly hidden from all role sidebars per the strict-filter fix in
`fix-sidebar-hide-null-permission-plan.md`. The `/` (Home) page also
hidden — public page, reachable via the shared `<Navbar>` link, not
role-specific.

## Deviations

- Step 2: had to provide explicit `uuid` values in the bulk_insert
  payload because the MariaDB driver used by the mysql MCP does not
  honor Prisma's `@default(uuid())` directive. Generated UUIDs in a
  Node one-liner with `crypto.randomUUID()` and passed them in the
  payload.
- Step 11+: discovered after Step 8 that the original plan's
  "no role-grant changes" premise was incomplete. With
  `pages.<route>` keys, the customer role no longer satisfies its own
  pages because it only has `customers.access`, not the new keys.
  Approved the multi-level wildcard + role grants fix in
  AskUserQuestion (option A). Follow-up Steps 11–16 added above.

## Risks

- **Race condition during the migration.** The two steps (INSERT then
  UPDATE) are not atomic at the SQL level. If a request hits the page
  gate between step 2 and step 3, `requirePageAccess` would still find
  the old permission ids — no behavior change, just a momentary window
  where the new keys exist but no pages point to them. Negligible risk
  in dev; mention if migrating prod.
- **`assertNotSystemPermission` in `permission-actions.ts:35` may
  reject creation of `pages.*` keys via the server action.** Not in
  scope here (we use direct SQL), but if a future contributor tries to
  recreate one of these via the admin UI, they'd get a "reserved system
  permission" error. Documented for awareness.
- **Type drift if `permissions-seed.ts` isn't updated.** Without step
  4, code that uses the new permission as a `PermissionString` literal
  (e.g. in a future server action) would fail type-check. Mitigated by
  step 4 itself.
- **Old keys stay referenced.** Future contributors may be confused why
  `pages.rbac` still exists alongside `pages.admin.rbac`. The plan's
  "Old keys" decision is explicit; document in the migration commit
  message.

## Verification Strategy

1. **DB shape**: `SELECT` the 12 gated rows joined with `auth_permission`
   to confirm each has its new dedicated key.
2. **Type check**: `npx tsc --noEmit` exits 0.
3. **Lint**: `npm run lint` exits 0.
4. **Runtime**: `next-devtools get_errors` returns empty.
5. **Sidebar simulation**: the existing admin user (`admin.access` +
   `pages.*`) sees the same 8 admin sidebar entries — semantic
   unchanged.
6. **Wildcard sanity**: `hasPermission(['pages.*'], 'pages.admin.courts')`
   returns `true` (manual test or Node one-liner).
7. **Browser (deferred, env-blocked)**.

## Deviations

(empty until implementation begins)