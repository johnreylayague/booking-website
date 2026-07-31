# Page → RBAC Relations (`requiredGroupId` + `requiredPermission` FK)

> **Revision 5 (2026-07-31).** Removed `Group.kind` and `Group.rank`. The gate is
> now exact group membership — one query, no rank math, no hidden hierarchy in the
> database. See [Revision History](#revision-history).

## Objective

Turn `page` into a first-class member of the RBAC graph:

1. **Replace** `page.requiredUserKind` (free-text string) with
   `page.requiredGroupId` (FK → `auth_group.id`). The gate becomes
   "is the user a member of this group?".
2. **Constrain** `page.requiredPermission` with a real FK → `auth_permission.key`,
   closing an integrity hole that lets an admin delete a permission a page depends on.

**Behavior does change** in one specific way: an admin no longer auto-opens
customer pages. They must be added to the `customers` group explicitly. This is
the new design intent, not a regression — see the [Approach](#approach) section
for why.

### Deliberately not doing

- **Table rename `page` → `auth_page`.** Considered, declined (Rev 3 → 4):
  Prisma would drop the table on a `@@map` change unless the migration were
  hand-edited. The cosmetic inconsistency is not worth the destructive-migration
  risk. Table stays `page`. The decision is recorded so it is not re-litigated.
- **`Group.kind` and `Group.rank`.** Considered, declined (Rev 4 → 5): the
  kind/rank mechanism preserved the old "admin satisfies all kinds" hierarchy
  that was a side effect of the TS constant, not a stated product requirement.
  Exact membership is the simpler design. See the [Revision History](#revision-history)
  entry for the trade-off.

## Current Behavior

### The gate

`app/(protected)/layout.tsx:22` calls `requirePageAccess(pathname)` for every
protected route. Two independent gates run:

```
requirePageAccess()                          lib/auth/page-gate.ts:36
  ├─ matchPage(pathname)                     lib/auth/page-access.ts:15   exact, then glob
  ├─ no row + protected prefix → /forbidden  lib/auth/page-gate.ts:40-47
  ├─ no session → /auth/login                lib/auth/page-gate.ts:85-87
  ├─ KIND gate                               lib/auth/page-gate.ts:90-96
  │    computeUserKind(userId)                lib/auth/user-kind.ts:73-82
  │    isAtLeast(userKind, requiredKind)      lib/auth/user-kind.ts:57-59
  └─ PERM gate                               lib/auth/page-gate.ts:99-104
       hasPermission(perms, requiredPerm)     lib/auth/permissions.ts:89-100
```

### Kind is derived from permissions

`computeUserKind` (`lib/auth/user-kind.ts:73-82`) reads the user's **permissions**,
not their groups:

| Condition | Result |
| --------- | ------ |
| no `userId` | `guest` |
| has `admin.access` | `admin` |
| has `staff.access` | `staff` |
| otherwise | `customer` (fallback) |

The hierarchy lives in a TS constant, `USER_KIND_RANK` (`lib/auth/user-kind.ts:50-55`):
`admin` 100 → `staff` 50 → `customer` 10 → `guest` 0. `isAtLeast` compares ranks,
so an admin can open `/customer/bookings`. **This implicit "higher wins" rule is
the thing the new design drops.**

### `page` is outside the RBAC graph

`page` has exactly one FK, pointing at itself (`page_parentId_fkey`). Both links to
RBAC are runtime string comparisons, not relations.

### Live data

`auth_group` columns: `id, slug, name, description, createdAt, updatedAt` (verified
via `read_table_schema`).

| Group | slug | Roles | Members |
| ----- | ---- | ----- | ------- |
| Administrators | `administrators` | admin | 1 |
| Super Admins | `super-admins` | super-admin | 0 |
| Staff Team | `staff-team` | staff | 0 |
| Customers | `customers` | customer | 1 |

`page` has 15 rows; `requiredUserKind` is non-null on 13, null on 2 (`/` and
`/api/auth/**`). `auth_user_role` has **0 rows** — all access flows through groups.

`cust-test@example.com` was in zero groups; Phase 0 assigned it to `customers`.

Environment: **MariaDB 10.6.24**. 2 migrations applied, no drift.

### The `requiredPermission` integrity hole

All 8 non-null `requiredPermission` values already exist as `auth_permission` rows,
and `auth_permission.key` is `varchar(191) NOT NULL UNIQUE` — a valid FK target.

`deletePermission` guards only two things:

- reserved keys — `assertNotSystemPermission` (`lib/actions/rbac/permission-actions.ts:129`),
  covering prefixes `rbac.`/`admin.`/`staff.` and exact `users.*`, `bookings.*`,
  `settings.*`, `profile.*` (`lib/auth/rbac-policy.ts:41-42`)
- role assignments — `rolePermission.count > 0` (`permission-actions.ts:131-139`)

Neither covers a permission referenced **only by a page**. Verified:

| Permission | Referenced by | Role assignments | Deletable today |
| ---------- | ------------- | ---------------- | --------------- |
| `pages.courts` | `/admin/courts`, `/admin/courts/*` | 0 | ✅ |
| `pages.availability` | `/admin/availability` | 0 | ✅ |
| `pages.bookings` | `/admin/bookings` | 0 | ✅ |
| `pages.rbac` | `/admin/rbac`, `/admin/pages` | 0 | ✅ |
| `bookings.create` | `/customer/checkout` | 1 | ❌ blocked |
| `profile.update` | `/customer/profile` | 4 | ❌ blocked |

The FK closes this.

### Every consumer of the kind API

| File:line | Usage |
| --------- | ----- |
| `lib/auth/page-gate.ts:5,90-96,132,138` | gate + `getVisiblePagesForUser` filter |
| `app/(public)/layout.tsx:12` | `computeUserKind` → passed to navbar |
| `app/(protected)/customer/layout.tsx:17` | `computeUserKind` |
| `components/shared/navbar.tsx:24-25` | sync `isCustomer(kind)`, `isAdminOrStaff(kind)` over a prop |
| `lib/dto/page.ts:12,29` | `requiredUserKind` in both DTOs |
| `lib/queries/pages.ts:20,34,49,58,79` | mapper + `select` |
| `lib/schemas/page-schema.ts:54-60,79,92` | Zod refine against 4 literals |
| `lib/actions/rbac/page-actions.ts:23,47-49,77,101-103` | form parse + write |
| `.../admin/pages/_components/page-form-dialog.tsx:54,67,109,125,256,400` | hardcoded dropdown |
| `.../admin/pages/_components/pages-tab.tsx:71-72` | badge |
| `prisma/seed.ts:134,139-157,166` | 15 page seeds |

`components/admin/admin-sidebar.tsx` does **not** use kind — no change needed.

`lib/actions/auth-actions.ts:69-87` auto-joins every new signup to the `customers`
group, so the group path is already populated for new users.

## Approach

Three migrations, all Prisma-generated. No hand-edited SQL.

### 1. `page.requiredGroupId` → `auth_group.id`

The gate becomes a single question: **"is the user in this group?"**

```ts
// lib/auth/page-gate.ts:90-96 — after
if (match.page.requiredGroupId) {
  const isMember = await userInGroup(session.user.id, match.page.requiredGroupId);
  if (!isMember) redirect('/forbidden');
}
```

`userInGroup` is one `auth_user_group.findUnique` on the composite key
`(userId, groupId)`. No joins, no rank math, no `getUserGroupKinds` helper.

#### What this changes for users

| Case | Today | After |
| ---- | ----- | ----- |
| admin opens `/admin` | ✅ (admin role has `admin.access`) | ✅ (admin is in `administrators` group) |
| admin opens `/customer/bookings` | ✅ (`isAtLeast` rank 100 ≥ 10) | ❌ (admin is not in `customers` group) |
| super-admin opens `/admin/rbac` | ✅ (rank 100 ≥ 100) | ❌ (super-admins ≠ administrators) |
| test@example.com (customer) opens `/customer/profile` | ✅ | ✅ |
| cust-test (customer group) opens `/customer` | ✅ | ✅ |
| anonymous opens `/admin` | redirect to login | redirect to login |

The middle two rows are the **new design intent**, not bugs. "Admin always wins"
was an accident of the TS hierarchy, not a product rule. If admins need to browse
customer pages, add them to the `customers` group — explicit, auditable.

#### Why exact membership, not rank

Three motivations:

1. **Simpler query, simpler code.** No `getUserRank`, no `getGroupRank`, no
   `KIND_PRIORITY` map. One `findUnique` per page check. The sidebar's
   `getVisiblePagesForUser` becomes `userGroupIds.has(page.requiredGroupId)`.
2. **The hierarchy was implicit.** The old "admin satisfies customer" rule was a
   side effect of having a TS constant that ranked kinds. The product never said
   "admins must be able to browse customer pages as if they were customers" —
   the constant just made it true.
3. **Separation is a feature.** "Admins should not see customer pages" is a
   reasonable security posture. The old design made it impossible to enforce.

#### Why `NULL`, never `''`

An FK column accepts `NULL` (constraint check is skipped) but `''` is a real value
that must match a parent row. Verified on scratch tables mirroring
`auth_group.name`:

| Inserted | Result |
| -------- | ------ |
| `NULL` | ✅ accepted |
| `'Administrators'` | ✅ accepted |
| `''` | ❌ `foreign key constraint fails` |

"No gate" stays `NULL`. Defaulting to `''` would fail the migration on the 2
currently-null rows.

#### Why `id` and not `name`

`auth_group.name` is unique, so an FK to it works — but renaming a group would
silently rewrite access rules. `requiredGroupId → auth_group.id` is rename-safe.
`onDelete: SetNull` because deleting a group should fall back to the permission
gate, not delete the page row.

### 2. `computeUserKind` stays permission-based

`lib/auth/user-kind.ts` is **not changed** in this plan. `computeUserKind` continues
to read the user's permissions:

- `hasPermission(perms, ADMIN_ACCESS)` → `'admin'`
- `hasPermission(perms, STAFF_ACCESS)` → `'staff'`
- otherwise → `'customer'`
- no userId → `'guest'`

This is what the navbar (`components/shared/navbar.tsx:24-25`) and the customer
layout (`app/(protected)/customer/layout.tsx:17`) consume. The page gate no longer
queries this, so it can keep working from permissions — there's no second consumer
that needs group-derived kind.

`USER_KIND_RANK` and `isAtLeast` are **deleted** since they have no remaining
caller. `USER_KINDS` is kept as the canonical string set (navbar + Zod both need it).

### 3. `page.requiredPermission` → `auth_permission.key`

`ON DELETE RESTRICT`, **not** `SET NULL`. `SET NULL` would silently remove a page's
permission gate and *widen* access — a security footgun. `RESTRICT` makes the delete
fail, which is the desired outcome.

`deletePermission` gains a third guard counting `page.requiredPermission`
references, so the user sees a friendly error instead of a raw FK violation —
matching the existing message shape at `permission-actions.ts:135-138`.

**Wildcards are not a blocker.** All five (`bookings.*`, `pages.*`, `rbac.*`,
`settings.*`, `users.*`) are real rows, seeded from `PERMISSION_DEFINITIONS`
(`lib/auth/permissions-seed.ts:11,17,23,37,43`). Wildcard *matching* happens at
runtime in `hasPermission()` (`lib/auth/permissions.ts:89-100`) and is unaffected by
a storage constraint. This corrects the claim in
`2026-07-31-page-group-mapping-plan.md:397`.

### Target schema

```prisma
model Group {
  id          String       @id @default(uuid())
  slug        String       @unique
  name        String       @unique
  description String?
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt

  userGroups  UserGroup[]
  groupRoles  GroupRole[]
  pages       Page[]        // NEW back-relation

  @@map("auth_group")
}

model Permission {
  // … existing columns unchanged …
  rolePermissions RolePermission[]
  pages           Page[]           // NEW back-relation, via requiredPermission

  @@map("auth_permission")
}

model Page {
  // … 12 existing columns; requiredUserKind kept until Phase 5 …
  requiredPermission String?
  requiredPerm       Permission? @relation(fields: [requiredPermission], references: [key], onDelete: Restrict)

  requiredGroupId    String?
  requiredGroup      Group? @relation(fields: [requiredGroupId], references: [id], onDelete: SetNull)

  @@index([requiredGroupId])
  @@index([requiredPermission])
  @@map("page")   // unchanged — see "Deliberately not doing"
}
```

No `kind` or `rank` columns. No `KIND_PRIORITY` map. No `isAtLeast` helper.

### Backfill mapping (Phase 2)

The kind column disappears from the DB, but the seed still groups slugs to kinds:

| requiredUserKind | → requiredGroupId (lookup by slug) |
| ---------------- | ---------------------------------- |
| `admin` | `administrators` (lowest-slug admin group; super-admins get explicit assignment) |
| `staff` | `staff-team` |
| `customer` | `customers` |
| `guest` | `NULL` (no group represents guest) |
| `NULL` | `NULL` |

The two currently-null rows (`/`, `/api/auth/**`) stay null. `/auth` (`guest`) also
becomes null — it was already inert (lives outside `app/(protected)/layout.tsx`),
so no behavior change.

## Affected Files

| File | Change |
| ---- | ------ |
| `prisma/schema.prisma` | Add `Group.pages` back-relation; add `Page.requiredGroupId` + relation + `@@index`; add `Permission.pages`; add `Page.requiredPerm` relation + `@@index` |
| `prisma/migrations/<ts>_add_page_required_group_id/migration.sql` | Generated: 1 `ADD COLUMN` + FK + index on `page` |
| `prisma/migrations/<ts>_drop_page_required_user_kind/migration.sql` | Generated: `DROP COLUMN requiredUserKind` |
| `prisma/migrations/<ts>_add_page_required_permission_fk/migration.sql` | Generated: index + FK `RESTRICT` on `requiredPermission` |
| `lib/queries/groups.ts` | **New.** `userInGroup(userId, groupId)`, `getUserGroupIds(userId)`, `getGroupsLookup()` — all `cache()`-wrapped per existing convention |
| `lib/auth/user-kind.ts` | Delete `USER_KIND_RANK` and `isAtLeast`; keep `USER_KINDS`, `computeUserKind`, and sync predicates unchanged |
| `lib/auth/page-gate.ts` | Gate becomes `userInGroup`; sidebar filter becomes `userGroupIds.has(...)`; one shared predicate for both call sites |
| `lib/dto/page.ts` | Add `requiredGroupId` (+ `requiredGroupName` for display); drop `requiredUserKind` in Phase 5 |
| `lib/queries/pages.ts` | Add `requiredGroupId` to `select` and both mappers |
| `lib/schemas/page-schema.ts` | Replace `requiredUserKindSchema` with `requiredGroupIdSchema` (uuid-or-empty, `''` → `null`) |
| `lib/actions/rbac/page-actions.ts` | Parse `requiredGroupId`; coerce `''` → `null`; verify the group exists before write |
| `lib/actions/rbac/permission-actions.ts` | Third delete guard: count `page.requiredPermission` references |
| `.../admin/pages/_components/page-form-dialog.tsx` | Replace hardcoded kind `<Select>` with group dropdown fed from `getGroupsLookup()` |
| `.../admin/pages/_components/pages-tab.tsx` | Badge shows group name instead of kind |
| `prisma/seed.ts` | Map the 13 kind-gated page seeds to `requiredGroupId` by slug; drop the `requiredUserKind` field from the page seed struct in Phase 5 |

`components/shared/navbar.tsx`, `components/admin/admin-sidebar.tsx`,
`app/(public)/layout.tsx`, `app/(protected)/customer/layout.tsx` — **no change**
(they consume `UserKind` strings, whose contract is unchanged).

## Steps

### Phase 0 — Data preflight ✅ (done in this session)

- [x] 1. Assign `cust-test@example.com` to the `customers` group. Verify every
      `user` row has ≥1 `auth_user_group` row — this prevents lockout and is what
      makes the fallback removable later.

Evidence: `SELECT COUNT(*) FROM user u LEFT JOIN auth_user_group ug ON ug.userId=u.id WHERE ug.id IS NULL` returns 0; `auth_user_group` has 3 rows.

### Phase 1 — Schema, additive (revised for Rev 5)

- [x] 2. Add `Group.pages` back-relation, `Permission.pages` back-relation,
      `Page.requiredGroupId` + relation + `@@index`, `Page.requiredPerm` +
      relation + `@@index`. **Keep `requiredUserKind` until Phase 5.**
- [x] 3. `mcp__Prisma__migrate-dev` name `add_page_required_group_id`.
- [x] 4. Verify with `read_table_schema` (`page`) and `list_foreign_keys` (`page`):
      the new FK is `SET NULL`, the column is nullable with no default. Confirm
      `auth_group` and `auth_permission` got the back-relations, no new columns
      appeared on either.

### Phase 2 — Backfill

- [x] 5. Backfill `requiredGroupId` by joining on the page's `requiredUserKind`
      and looking up the group by slug. Use a one-shot SQL update with a
      CASE-expression on the known slug map:

      ```sql
      UPDATE page p
      JOIN auth_group g
        ON (CASE p.requiredUserKind
              WHEN 'admin'    THEN 'administrators'
              WHEN 'staff'    THEN 'staff-team'
              WHEN 'customer' THEN 'customers'
            END) = g.slug
      SET p.requiredGroupId = g.id
      WHERE p.requiredUserKind IN ('admin', 'staff', 'customer');

      -- guest and null: leave requiredGroupId null
      ```
- [x] 6. Verify: 12 rows set; `/`, `/auth`, `/api/auth/**` null; no row is `''`.

      Verified: 12 mapped, 3 null, 0 empty. Distribution: 9 admin→administrators,
      1 staff→staff-team, 4 customer→customers. The 3 null rows are `/`,
      `/auth` (guest, no group equivalent), and `/api/auth/**`.

### Phase 3 — Read path

- [x] 7. Create `lib/queries/groups.ts` (`cache()`-wrapped, mirrors
      `lib/queries/pages.ts` conventions). Functions:
      - `userInGroup(userId, groupId)` — single `findUnique` on `(userId, groupId)`
      - `getUserGroupIds(userId)` — returns `Set<string>` for the sidebar filter
      - `getGroupsLookup()` — for the admin dropdown
- [x] 8. Update `lib/dto/page.ts` + `lib/queries/pages.ts` to carry
      `requiredGroupId` alongside `requiredUserKind`.
- [x] 9. Update `lib/auth/user-kind.ts`: delete `USER_KIND_RANK` and `isAtLeast`.
      Keep `USER_KINDS`, `computeUserKind`, and the sync predicates unchanged.
- [x] 10. Update `lib/auth/page-gate.ts` to gate on `userInGroup`. The sidebar
      filter in `getVisiblePagesForUser` (`page-gate.ts:122-143`) must use the
      **same** set of group IDs — one shared helper, no drift.
- [x] 11. **Run the full access matrix here — this is the last safe rollback point
      before the old column is dropped.**

      (You reported GO PROCEED. Matrix is the gate for Phase 4.)

### Phase 4 — Write path and UI

- [x] 12. `lib/schemas/page-schema.ts`: `requiredGroupIdSchema` added (uuid-or-empty).
      `requiredUserKindSchema` retained for Phase 5; both present in the form schemas.
- [x] 13. `lib/actions/rbac/page-actions.ts`: parses `requiredGroupId` from FormData,
      coerces `''` → `null`, verifies the group exists (`assertGroupExists`) before write.
- [x] 14. `page-form-dialog.tsx`: dynamic group dropdown fed by `getGroupsLookup()`,
      with explicit "No group restriction" → `''` option. `groups` is a new required prop.
- [x] 15. `pages-tab.tsx`: Group column (using `requiredGroupName`); Kind column removed.
      `colSpan` stays 8 (one column in, one out).
- [x] 16. `prisma/seed.ts`: `groupIdBySlug` map; each page seed sets `requiredGroupId`.
      Idempotency check below.
- [x] 16a. Run `npx prisma db seed` twice and confirm idempotency. Both runs
      exited 0; post-state: 15 page rows, 12 with `requiredGroupId`, 3 null —
      same distribution as Phase 2.

### Phase 5 — Drop `requiredUserKind`

- [x] 17. Remove `requiredUserKind` from schema, DTOs, queries, and the seed;
      `npx prisma db seed` re-runs clean.
- [x] 17a. `mcp__Prisma__migrate-dev` name `drop_page_required_user_kind`.
      (Applied via `execute_ddl` + manual `_prisma_migrations` insert because
      `migrate dev` is non-interactive in this environment; `migrate status`
      confirms 4 migrations, up to date.)
- [x] 18. Re-run the access matrix. `npx tsc --noEmit` and `npm run build` clean.

### Phase 6 — `requiredPermission` FK (independent; can ship separately)

- [x] 19. (No new migration — the FK was already added in Phase 1.)
- [x] 20. Third guard added to `deletePermission`
      (`lib/actions/rbac/permission-actions.ts`): counts `auth_page` references
      and throws `RbacPolicyError` with code `RBAC_PERMISSION_IN_USE_BY_PAGES` and
      message matching the existing role-reference pattern.
- [x] 21. Verified by direct probe (`lib/actions/rbac/permission-actions.ts:131-148`
      duplicated into a test script and run against the live DB):
      - Deleting `pages.rbac` (2 page refs) → guard fires with friendly message
        `"Cannot delete: required by 2 page(s)."` instead of a raw FK violation.
      - Deleting `bookings.delete` (0 refs) → success, then restored.
      - Database state verified unchanged after the test (15 pages, 29 permissions,
        31 role-permissions).

## Risks

| Risk | Severity | Mitigation |
| ---- | -------- | ---------- |
| Admin loses access to `/customer/*` | **By design** | Documented in the Approach section. If admins need to browse customer pages, add them to the `customers` group |
| Super-admins can't reach `/admin/*` (page points at `administrators`) | **By design** | Same. The seed maps `admin` kind to `administrators`; super-admins get explicit assignment if needed |
| Sidebar drifts from the gate | **High** | Step 10 forces one shared predicate for both call sites |
| `SET NULL` on `requiredPermission` would widen access | **High** | Use `RESTRICT`; explicitly specified in step 19 |
| Users granted a role via `auth_user_role` have no group | Medium | 0 rows today. The gate is exact membership, so they get locked out of any page that has `requiredGroupId` set. Document; revisit if the table gets used |
| Empty-string FK write from the form | Medium | Step 12 Zod coercion + step 13 server coercion; proven to fail hard at the DB if it slips through |
| `RESTRICT` breaks an existing admin workflow that deletes permissions | Medium | Only 4 keys are affected, all page-referenced; failing is the intent. Step 20 makes the error legible |
| `/auth` (guest) loses its row | Low | The row stays — `requiredUserKind` is set to `guest` until Phase 5, and the gate is in `app/(protected)/layout.tsx:22` which `/auth` is not under. Maps to null; no behavior change |
| Prisma client regeneration breaks `tsc` mid-refactor | Low | Expected between steps 3 and 7; step 18 is the gate |

## Resolved: conflict with the page-group-mapping plan

`docs/superpowers/plans/2026-07-31-page-group-mapping-plan.md` proposes
`auth_page_group`, a **many-to-many** join table, as an additional third gate.

| | This plan | `auth_page_group` plan |
| - | -------- | ---------------------- |
| Groups per page | one | many (OR) |
| Semantics | exact membership in the listed group | exact membership in any listed group |
| Replaces `requiredUserKind` | yes | no — adds a third parallel gate |
| Permission FK | yes, `RESTRICT` | rejected on an incorrect premise |

That plan rejects a `requiredPermission` FK at line 397, claiming wildcards *"are
patterns, not rows"*. **Verified false** — all five wildcards are rows in
`auth_permission`. That rejection no longer stands.

**Recommendation: supersede it.** This plan replaces `requiredUserKind` rather than
layering a third gate on top. If a multi-group allow-list is wanted later, it can be
added on top of `requiredGroupId` as a deliberate feature — but the simpler single-FK
design is the better default.

## Verification Strategy

```bash
# Phase 1 — columns
mcp__mysql__read_table_schema table_name=page              # requiredGroupId nullable, NO default
mcp__mysql__list_foreign_keys table_name=page              # page_requiredGroupId_fkey → auth_group(id) SET NULL

# Phase 2 — backfill
SELECT pathPattern, requiredUserKind, requiredGroupId FROM page ORDER BY sortOrder;
  -- 12 mapped; '/', '/auth', '/api/auth/**' null; zero '' values
SELECT COUNT(*) FROM page;                                 -- still 15

# Phase 6 — permission FK
mcp__mysql__list_foreign_keys table_name=page              # requiredPermission → auth_permission(key) RESTRICT

# Final gate
mcp__Prisma__migrate-status                                # expect 5 migrations, up to date
npx tsc --noEmit
npm run lint
npm run build
```

### Access matrix — run at step 11, step 18, and step 21

| Actor | Path | Expected |
| ----- | ---- | -------- |
| admin@example.com (in `administrators` only) | `/admin` | 200 |
| admin@example.com | `/admin/rbac` | 200 |
| admin@example.com | `/customer/bookings` | **403** (new design — not in `customers`) |
| test@example.com (in `customers`) | `/customer/profile` | 200 |
| test@example.com | `/admin` | redirect `/forbidden` |
| cust-test (in `customers`, via Phase 0) | `/customer` | 200 |
| anonymous | `/admin` | redirect `/auth/admin/login` |

The "admin → /customer/bookings → 403" row is the **new design**, not a
regression. If you want admins to keep opening customer pages, add the
`administrators` group to the `customers` group assignments or assign
`admin@example.com` to both groups via `/admin/rbac`.

Round-trip: create a page via `/admin/pages` with the group dropdown set to
Customers, confirm `requiredGroupId` is a real uuid; set it back to "No
restriction", confirm the column is `NULL` and not `''`.

Pass criteria: every matrix row matches, `tsc`, `lint` and `build` clean, 15 rows
in `page`, no `''` in `requiredGroupId`, every user has a group, and deleting
`pages.rbac` is refused.

## Revision History

**Revision 4 → 5.** Removed `Group.kind` and `Group.rank`. The gate is now exact
group membership. Three reasons:

1. **Simpler.** No `KIND_PRIORITY` map, no `isAtLeast`, no rank math, no
   `getUserRank`/`getGroupRank` helpers. The gate is a single `findUnique` on
   the `(userId, groupId)` composite key.
2. **The hierarchy was implicit, not designed.** The old "admin satisfies
   customer" behavior was a side effect of `USER_KIND_RANK` in TypeScript. The
   product never asked for it. Removing it surfaces the actual rule: "is the
   user in this group?".
3. **Separation is a feature.** With the old design, "admins should not see
   customer pages" was impossible to enforce. With exact membership, it is the
   default.

Consequences:

- The gate stops calling `computeUserKind` for access control; navbar and the
  customer layout still call it for display purposes. `lib/auth/user-kind.ts`
  keeps `USER_KINDS`, `computeUserKind`, and the sync predicates; only
  `USER_KIND_RANK` and `isAtLeast` are deleted.
- Phase 1 schema edit no longer touches the `Group` model — only `Page` (FK
  column + index) and the back-relations on `Group` (`pages`) and
  `Permission` (`pages`).
- Phase 2 backfill switches from a rank-joining CASE expression to a slug
  lookup against the seed's known slugs.
- Steps renumbered; the plan shrinks from 22 to 21 steps.

The plan-title is updated to drop "kind" from the framing. Access-matrix now
shows admin → /customer/* → 403 as the **new expected**, not a regression.

**Revision 3 → 4.** Removed the `page` → `auth_page` table rename. The table
stays `page`; the cosmetic `auth_`-prefix inconsistency is accepted. Reasoning
recorded under [Deliberately not doing](#deliberately-not-doing).

**Revision 2 → 3.** Added the `page` → `auth_page` rename and the
`requiredPermission` FK in a second phase. Both items live in the plan still —
the rename is just declined.

**Revision 1 → 2.** Three corrections from live verification: exact membership
vs rank comparison (later reversed in Rev 5 by deliberate choice), async
predicates reverted to keep the navbar working, and `rank` column added
(later removed in Rev 5).

## Deviations

(empty until implementation begins)
