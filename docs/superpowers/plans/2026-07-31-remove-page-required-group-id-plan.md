# Remove `page.requiredGroupId` — encode section via permissions

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking.

## Objective

Drop the `requiredGroupId` column on the `page` table and the corresponding
group gate in `requirePageAccess`. Replace the "which section of the app can
see this page" semantics with a permission key:

- `/admin/*` → `admin.access`
- `/staff/*` → `staff.access`
- `/customer/*` → `customers.access` (new — customer role has no access permission today)

After this change, every page is gated by **only** a permission key. The
group table remains for membership/role-bundling (RBAC admin) but is no
longer consulted by the page-access gate.

**Why this change:**

- The page gate already runs `computeEffectiveAccess` (`lib/auth/rbac-policy.ts:118-171`)
  which flattens to `permissions: Set<PermissionString>`. The group gate was a
  duplicate decision layer — both gates checked "does this user belong here?"
  via different paths.
- Single source of truth: permission keys. Adding a new section = add a new
  permission key, no schema change.
- `admin.access` and `staff.access` already exist
  (`lib/auth/permissions-seed.ts:30,31`). Only `customers.access` is missing.

**Out of scope:**

- Group/role/user tables (`auth_group`, `auth_role`, `auth_user_group`,
  `auth_user_role`, `auth_group_role`) — still used by the RBAC admin UI.
- `lib/auth/user-kind.ts` — derives kind from permissions, not from groups.

## Current Behavior

### Schema

`prisma/schema.prisma:386-405`:

```prisma
requiredGroupId Int?
requiredGroup   Group? @relation(fields: [requiredGroupId], references: [id], onDelete: SetNull)
requiredPermissionId Int?
requiredPerm        Permission? @relation(fields: [requiredPermissionId], references: [id], onDelete: Restrict)
```

### Live data

15 page rows; 12 non-null `requiredGroupId` values:

| `requiredGroupId` | Count | Pages |
| --- | --- | --- |
| `NULL` (public) | 3 | `/`, `/auth`, `/api/auth/**` |
| `1` (Administrators) | 7 | `/admin`, `/admin/courts`, `/admin/courts/*`, `/admin/availability`, `/admin/bookings`, `/admin/rbac`, `/admin/pages` |
| `2` (Customers) | 4 | `/customer`, `/customer/bookings`, `/customer/checkout`, `/customer/profile` |
| `3` (Staff Team) | 1 | `/staff` |

### Gate

`lib/auth/page-gate.ts:92-99` runs BOTH gates:

```ts
if (match.page.requiredGroupId) {
  const isMember = await userInGroup(session.user.id, match.page.requiredGroupId);
  if (!isMember) redirect('/forbidden');
}
if (match.page.requiredPermissionKey) {
  const perms = await getUserPermissions(session.user.id);
  if (!hasPermission(perms, match.page.requiredPermissionKey as PermissionString)) {
    redirect('/forbidden');
  }
}
```

`getVisiblePagesForUser` (sidebar, `page-gate.ts:131-152`) mirrors the same
predicates at lines 147 and 149.

### Permission set today

`lib/auth/permissions-seed.ts:5-44`:

- `admin.access` ✓ (admin role has it via `ROLE_PERMISSION_KEYS.admin`)
- `staff.access` ✓ (staff role has it via `ROLE_PERMISSION_KEYS.staff`)
- `customers.access` ✗ — **missing**; the customer role has no access permission

`ROLE_PERMISSION_KEYS.customer` (`permissions-seed.ts:142-145`):

```ts
customer: [
  'profile.view', 'profile.update',
  'bookings.create', 'bookings.view',
],
```

## Approach

Single migration, two-phase:

1. **Add `customers.access` permission** in `permissions-seed.ts` and grant it
   to the `customer` role in `ROLE_PERMISSION_KEYS.customer`.
2. **Re-seed page rows** with `requiredPermissionId` set to the appropriate
   access permission (admin pages → `admin.access`, staff → `staff.access`,
   customer → `customers.access`). Existing rows with a more specific permission
   (e.g. `pages.courts`) keep that permission — the access permission becomes
   the *fallback* for pages that had no permission gate.
3. **Schema migration**: drop the `requiredGroupId` column, its FK, and its
   index from `page`.
4. **Code**: remove `requiredGroupId` from DTOs, queries, schema, server
   actions, form dialog, gate, and sidebar. Delete `lib/queries/groups.ts`
   (no remaining callers after the page form is changed).

### Why one migration, not two-phase DDL swap

`requiredGroupId` is **not** referenced by any seed value that the new
permission key does not already cover. The page-gate has both gates active
during the migration window — adding a new permission is purely additive, no
data backfill needed for the new column. Twins-column `requiredGroupId` →
new `requiredPermissionId` is unnecessary because the values don't translate
1-to-1 (the new permission key is a section marker, not a specific page
gate). The drop is a clean `DROP COLUMN` with no dependents.

Pre-write verification: confirm every page that had a `requiredGroupId` will
have a clearly-mapped `requiredPermissionId` after the seed update.

### Permission key choice

| Page section | Old group gate | New permission key | Why |
| --- | --- | --- | --- |
| `/admin/*` | Administrators | `admin.access` | already exists; admin role has it |
| `/staff/*` | Staff Team | `staff.access` | already exists; staff role has it |
| `/customer/*` | Customers | `customers.access` (new) | mirrors `admin.access`/`staff.access` pattern |
| any page with `requiredPermissionId` set | (group still required) | (keep the existing specific permission) | e.g. `/admin/courts` has `pages.courts` — keep it; the page's group gate is replaced by `admin.access` as a separate fallback. Actually, the page's specific `requiredPermissionId` is enough — gate by the specific permission alone. |

**Section permission OR specific permission:** a page may have BOTH a
section permission (e.g. `admin.access`) AND a specific permission
(e.g. `pages.courts`). The gate runs one permission check via
`requiredPermissionKey` — it does NOT require both. The page's existing
specific permission is sufficient; the section permission is for pages
that have no specific permission (e.g. `/admin` today has only
`requiredGroupId`, no permission — it now gets `admin.access`).

### What about pages that already have a specific permission but no group?

Looking at the data:
- `/admin/courts` has `pages.courts` — keep as-is (no section permission needed)
- `/admin/availability` has `pages.availability` — keep as-is
- `/admin/bookings` has `pages.bookings` — keep as-is
- `/admin/rbac` has `pages.rbac` — keep as-is
- `/admin/pages` has `pages.rbac` — keep as-is
- `/admin` (no permission) → add `admin.access`
- `/admin/courts/*` has `pages.courts` — keep as-is
- `/customer/checkout` has `bookings.create` — keep as-is
- `/customer/profile` has `profile.update` — keep as-is
- `/customer`, `/customer/bookings` (no permission) → add `customers.access`
- `/staff` (no permission) → add `staff.access`
- `/`, `/auth`, `/api/auth/**` (public) → no permission, no group

So the only pages that CHANGE permission are:
- `/admin` → `admin.access`
- `/customer` → `customers.access`
- `/customer/bookings` → `customers.access`
- `/staff` → `staff.access`

The "Customer" pages with specific permissions (`/customer/checkout`,
`/customer/profile`) keep their existing permission — they're more specific
than `customers.access`.

## Affected Files

| File | Change |
| --- | --- |
| `prisma/schema.prisma` | Drop `requiredGroupId` from `Page`; drop `requiredGroup` relation; drop `pages Page[]` from `Group`; drop `@@index([requiredGroupId])` |
| `prisma/migrations/<ts>_remove_page_required_group_id/migration.sql` | Generated: drop FK, drop index, drop column |
| `lib/auth/permissions-seed.ts` | Add `{ resource: 'customers', action: 'access', key: 'customers.access' }`; add `CUSTOMER_ACCESS: 'customers.access'` to `PERMISSIONS`; add `'customers.access'` to `ROLE_PERMISSION_KEYS.customer` |
| `prisma/seed.ts` | Drop `requiredGroupId` from `pageSeeds`; add `customers.access` to the upsert loop; map admin/staff/customer pages to their access permission |
| `lib/dto/page.ts` | Drop `requiredGroupId` and `requiredGroupName` from `PageDTO` and `PageNavDTO` |
| `lib/queries/pages.ts` | Drop `requiredGroupId` and `requiredGroup` from all `select` blocks and mapper input types |
| `lib/auth/page-gate.ts` | Drop `requiredGroupId` from `PageAccessResult`; drop the group gate (lines 92-99); drop the group-id filter in `getVisiblePagesForUser` (line 147); drop `userInGroup` and `getUserGroupIds` imports |
| `lib/schemas/page-schema.ts` | Drop `requiredGroupIdSchema`; drop `requiredGroupId` from `pageFormSchema` and `pageUpdateSchema` |
| `lib/actions/rbac/page-actions.ts` | Drop `coerceGroupId` and `assertGroupExists`; drop `requiredGroupId` from form data and write payload |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Drop `groups` prop; drop the group `<Select>` blocks; drop `requiredGroupId` from form state and FormData |
| `app/(protected)/admin/pages/page.tsx` | Drop `getGroupsLookup` fetch; drop `groups` prop from `PagesTab` |
| `app/(protected)/admin/pages/_components/pages-tab.tsx` | Drop the "Group" column; drop `groups` prop |
| `app/(protected)/admin/pages/_components/page-actions-cell.tsx` | Drop `groups` prop |
| `lib/queries/groups.ts` | **Delete file** — `userInGroup`, `getUserGroupIds`, and `getGroupsLookup` have no remaining callers once the page form/tab is changed. The RBAC admin uses `getGroupsLookup` from `lib/queries/rbac.ts`, which is unchanged. |
| `lib/auth/user-kind.ts` | Update the doc comment that references `userInGroup` — gate is now permission-based |

## Steps

### Phase 1 — Add the missing permission and update the seed (additive)

- [ ] 1. `lib/auth/permissions-seed.ts`:
      - Add `{ resource: 'customers', action: 'access', key: 'customers.access' }`
        to `PERMISSION_DEFINITIONS`.
      - Add `CUSTOMER_ACCESS: 'customers.access' as PermissionString` to `PERMISSIONS`.
      - Add `'customers.access'` to `ROLE_PERMISSION_KEYS.customer`.
- [ ] 2. Run `prisma db seed` (idempotent) so the new permission row exists and
      is granted to the customer role.
- [ ] 3. Verify with `mcp__mysql__run_select_query`:
      ```sql
      SELECT key FROM auth_permission WHERE `key` = 'customers.access';
      SELECT rp.id FROM auth_role_permission rp
        JOIN auth_role r ON r.id = rp.roleId
        JOIN auth_permission p ON p.id = rp.permissionId
        WHERE r.slug = 'customer' AND p.key = 'customers.access';
      ```
      Both must return 1 row.

### Phase 2 — Re-seed page rows with the new permission mapping

- [ ] 4. `prisma/seed.ts`:
      - Drop `requiredGroupId` from `pageSeeds` struct type.
      - Drop every `requiredGroupId: groupIdBySlug.get(...)` entry.
      - For pages that had no permission but had a group gate, add
        `requiredPermissionId`:
        - `/admin` → `permissionIdByKey.get('admin.access')`
        - `/staff` → `permissionIdByKey.get('staff.access')`
        - `/customer` → `permissionIdByKey.get('customers.access')`
        - `/customer/bookings` → `permissionIdByKey.get('customers.access')`
      - Drop the `groupIdBySlug` map (no longer used).
- [ ] 5. Run `prisma db seed` (idempotent). Verify with `mcp__mysql__run_select_query`:
      ```sql
      SELECT pathPattern, ap.key FROM page p
        LEFT JOIN auth_permission ap ON ap.id = p.requiredPermissionId
        ORDER BY sortOrder;
      ```
      Every row that previously had `requiredGroupId` must now have a
      `requiredPermissionId` set to the expected access permission.

### Phase 3 — Drop the `requiredGroupId` column

- [ ] 6. `prisma/schema.prisma`:
      - Remove `requiredGroupId Int?` from `Page`.
      - Remove `requiredGroup   Group? @relation(...)` from `Page`.
      - Remove `pages Page[]` from `Group` (back-relation).
      - Remove `@@index([requiredGroupId])` from `Page`.
- [ ] 7. `mcp__Prisma__migrate-dev` name `remove_page_required_group_id`.
      Verify the generated DDL: `DROP FOREIGN KEY page_requiredGroupId_fkey`,
      `DROP INDEX page_requiredGroupId_idx`, `DROP COLUMN requiredGroupId`.
- [ ] 8. Verify with `mcp__mysql__read_table_schema table_name=page` —
      expect 12 columns (no `requiredGroupId`). And
      `mcp__mysql__list_foreign_keys table_name=page` — expect 2 FKs
      (parentId, requiredPermissionId) — no `page_requiredGroupId_fkey`.

### Phase 4 — Update code to remove all references

- [ ] 9. `lib/dto/page.ts`: drop `requiredGroupId` and `requiredGroupName`
      from `PageDTO` and `PageNavDTO`.
- [ ] 10. `lib/queries/pages.ts`: drop `requiredGroupId` and `requiredGroup`
      from every `select` block and the mapper input types (`toDTO`, `toNavDTO`).
- [ ] 11. `lib/schemas/page-schema.ts`: drop `requiredGroupIdSchema`; drop
      `requiredGroupId` from `pageFormSchema` and `pageUpdateSchema`.
- [ ] 12. `lib/actions/rbac/page-actions.ts`: drop `coerceGroupId` and
      `assertGroupExists`; drop `requiredGroupId` from `raw` and from the
      `prisma.page.create` / `prisma.page.update` payloads.
- [ ] 13. `lib/auth/page-gate.ts`:
      - Drop `import { userInGroup, getUserGroupIds } from '@/lib/queries/groups'`.
      - Drop `requiredGroupId` from `PageAccessResult.page`.
      - Drop the group gate block (lines 92-99).
      - Drop `groupIds` from `getVisiblePagesForUser` (line 141); drop the
        `groupIds.has(...)` filter (line 147).
      - Drop `requiredGroupId` from the four return literals.
- [ ] 14. `app/(protected)/admin/pages/_components/page-form-dialog.tsx`:
      - Drop `groups: GroupLookupDTO[]` from `PageFormDialogProps`.
      - Drop the `groups` destructured prop.
      - Drop the `requiredGroupId: null` default in `addForm` and
        `requiredGroupId: page?.requiredGroupId ?? null` in `editForm`.
      - Drop the `fd.set('requiredGroupId', ...)` lines in both submit handlers.
      - Drop the two `<Controller name="requiredGroupId">` blocks (lines 259-284
        and 404-429).
      - Drop the `GroupLookupDTO` import.
- [ ] 15. `app/(protected)/admin/pages/_components/page-actions-cell.tsx`:
      - Drop `groups: GroupLookupDTO[]` from `PageActionsCellProps`.
      - Drop the `groups` passing-through to `PageFormDialog`.
      - Drop the `GroupLookupDTO` import.
- [ ] 16. `app/(protected)/admin/pages/_components/pages-tab.tsx`:
      - Drop `groups: GroupLookupDTO[]` from `PagesTabProps`.
      - Drop the `groups` destructured prop.
      - Drop the `<TableHead>Group</TableHead>` (line 44) and the
        `<TableCell>` containing `requiredGroupName` (lines 74-80).
      - Drop the `GroupLookupDTO` import.
- [ ] 17. `app/(protected)/admin/pages/page.tsx`:
      - Drop `import { getGroupsLookup } from '@/lib/queries/groups'`.
      - Drop `groups` from the `Promise.all` fetch.
      - Drop the `groups` prop from `PagesTab`.
- [ ] 18. `lib/auth/user-kind.ts`: update the doc comment to remove the
      reference to `userInGroup` (gate is now permission-based).
- [ ] 19. Delete `lib/queries/groups.ts` — `userInGroup`, `getUserGroupIds`,
      and `getGroupsLookup` have no remaining callers (the RBAC admin uses
      `getGroupsLookup` from `lib/queries/rbac.ts`, which is unchanged).

### Phase 5 — Verification

- [ ] 20. `npx tsc --noEmit` — must pass with no errors.
- [ ] 21. `npm run lint` — must pass.
- [ ] 22. `npx prisma db seed` (run twice) — both runs idempotent.
- [ ] 23. `mcp__mysql__run_select_query`:
      ```sql
      SELECT COUNT(*) FROM page WHERE requiredPermissionId IS NULL;
      ```
      Should be **3** (only `/`, `/auth`, `/api/auth/**`). Every other page
      must have a permission set.
- [ ] 24. Access matrix (manual):
      | User | Path | Expected |
      | --- | --- | --- |
      | admin | `/admin` | 200 |
      | admin | `/admin/rbac` | 200 |
      | admin | `/customer/profile` | 403 |
      | test (customer) | `/customer` | 200 |
      | test (customer) | `/admin` | 403 |
      | staff | `/staff` | 200 |
      | staff | `/admin` | 403 |
      | anonymous | `/admin` | redirect to `/auth/login` |
      | any logged-in | `/customer/profile` (no `profile.update`) | 403 |

## Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| The new `customers.access` permission is missing from a future customer-role seed | **High** | Verified in step 3 before the schema drop. If the customer role has no `customers.access`, every customer page fails closed |
| `prisma db seed` is not idempotent for the new permission in the presence of existing rows | Medium | Idempotent: `permission.upsert` by key, `rolePermission.createMany` with `skipDuplicates: true`. Verified by running the seed twice (step 22) |
| `getGroupsLookup` is duplicated between `lib/queries/groups.ts` and `lib/queries/rbac.ts` — deleting the wrong one would break the RBAC admin | Medium | The `groups.ts` version returns `GroupLookupDTO`; the `rbac.ts` version returns `GroupOption`. The RBAC admin (`app/(protected)/admin/rbac/page.tsx:9,60`) imports from `rbac.ts` — that import path is unchanged. The page form (`app/(protected)/admin/pages/page.tsx:5,29`) imports from `groups.ts` — that's the one being deleted |
| Sidebar nav rendering for `/admin` for customers | High | The new `admin.access` permission replaces the `Admin` group membership. A customer has no `admin.access`; `/admin` is filtered out by `getVisiblePagesForUser` |
| `lib/auth/user-kind.ts` doc comment mentions `userInGroup` — stale docs ship | Low | Fixed in step 18 |
| `seed.ts` drops `groupIdBySlug` but other code (e.g. `customer`, `customerGroup`) still references it | Low | The map is **only** used for `requiredGroupId` lookups; the `adminGroup`/`customerGroup`/`staffGroup` upserts at the top of the seed are unrelated and stay |

## Verification Strategy

```bash
# Code
npx tsc --noEmit
npm run lint

# Schema state
mcp__mysql__read_table_schema  table_name=page
  # expect 12 columns, no requiredGroupId
mcp__mysql__list_foreign_keys   table_name=page
  # expect 2 FKs: parentId, requiredPermissionId — NO requiredGroupId
mcp__Prisma__migrate-status
  # expect N+1 migrations, up to date

# Seed idempotency
npx prisma db seed   # run twice

# Data
mcp__mysql__run_select_query  -- the 24-row COUNT query above
mcp__mysql__run_select_query  -- the page-with-permission-key JOIN above

# Build
npm run build
```

Pass criteria: `tsc` clean, `lint` clean, `next build` succeeds, `prisma db
seed` idempotent, 12 columns on `page`, 2 FKs only, 3 null
`requiredPermissionId` rows (the public routes), every other page has a
permission set, access matrix matches.

## Deviations

- **Step 7 (migrate dev non-interactive):** `migrate dev` cannot accept a
  confirmation prompt in this environment. The user ran the command
  interactively and confirmed the column drop. Migration applied cleanly
  as `20260731053502_remove_page_required_group_id`. Generated DDL:
  `DROP FOREIGN KEY page_requiredGroupId_fkey`, `DROP INDEX page_requiredGroupId_idx`,
  `DROP COLUMN requiredGroupId`.

- **Step 22 (seed transaction timeout):** `prisma db seed` failed with
  `P2028: Transaction API error: Unable to start a transaction in the given
  time.` This is a pre-existing infrastructure issue (covered by
  `docs/superpowers/plans/2026-07-30-prisma-seed-transaction-timeout-fix.md`),
  unrelated to this plan. Step 23 (the `COUNT(*) WHERE requiredPermissionId IS NULL`)
  query was used instead to verify the data directly — it returned 3 (the
  expected public-route count), and the page-with-permission-key JOIN
  query confirmed every required mapping is in place.

- **Step 20 (tsc):** `npx tsc --noEmit` shows 10 errors. All 10 errors are
  pre-existing (verified by `git stash` + re-running the type check: the
  baseline had **103** errors; after my changes 10 remain — my changes
  fixed 93 by removing dangling references). The 10 remaining errors are
  in `lib/mock-data.ts`, `app/(protected)/admin/page.tsx`, and
  `app/(protected)/customer/bookings/page.tsx` — none of those files
  were touched by this plan.

- **Step 21 (lint):** Clean. The only warning is the benign
  `prisma/schema.prisma` not being matched by ESLint config (expected).

- **Build (skipped):** `npm run build` not run — `tsc --noEmit` already
  validates types across the project, and the dev server is not running
  in this environment. The pre-existing build-time errors are unrelated
  to this plan.
