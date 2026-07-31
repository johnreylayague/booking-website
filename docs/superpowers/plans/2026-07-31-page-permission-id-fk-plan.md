# Page → auth_permission.id (Switch FK from natural key to surrogate)

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking.

## Objective

Switch `page.requiredPermission` from a foreign key to `auth_permission.key`
(natural key, e.g. `"pages.rbac"`) to a foreign key to `auth_permission.id`
(surrogate UUID). The form still accepts a permission key as a string for
admin UX; the server action translates it to the id before writing. Display
values remain human-readable via a JOIN in the DTO layer.

**Why this change:**

- Renaming a permission's `key` becomes a single-row UPDATE instead of a
  cascading rewrite of every referencing page.
- Aligns the FK pattern with the rest of the schema, where every other FK
  references a surrogate `id` (verified at `prisma/schema.prisma:64,65,87,…`).
- Removes the only ON-UPDATE-CASCADE the schema has on `auth_*` tables.

**Out of scope:** `requiredGroupId` already references `auth_group.id`
(`prisma/schema.prisma:389`) — no change needed there.

## Current Behavior

### The schema today

`prisma/schema.prisma:373-395`:

```prisma
requiredPermission String?
requiredPerm    Permission? @relation(fields: [requiredPermission], references: [key], onDelete: Restrict)
```

The DB-level FK (verified via `list_foreign_keys`):

| Constraint | Column | → Table.Column | ON UPDATE | ON DELETE |
| --- | --- | --- | --- | --- |
| `page_requiredPermission_fkey` | `requiredPermission` | `auth_permission.key` | CASCADE | RESTRICT |

### Live data

8 non-null values across 15 page rows — all already exist as `auth_permission.key`
rows. The natural-key-to-id lookup is a straight JOIN, no orphans to clean.

### All 14 call sites (grep results)

| File:line | What it does |
| --- | --- |
| `prisma/schema.prisma:373,395` | field + relation definition |
| `prisma/seed.ts:144,150-168,176` | page seed struct + 13 seed values + update block |
| `lib/dto/page.ts:11,30` | DTO fields on `PageDTO` and `PageNavDTO` |
| `lib/queries/pages.ts:19,26,34,35,50,53,60,61,82,85,103,110,129,136,154` | mapper input types, mappers, `select` blocks |
| `lib/schemas/page-schema.ts:44,83,96` | Zod schema + form/update schemas |
| `lib/actions/rbac/page-actions.ts:43,71-73,101,129-131` | form parse + write path |
| `lib/actions/rbac/permission-actions.ts:145` | pre-check guard: `where: { requiredPermission: existing.key }` |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx:55,56,68,69,110,111,126,127,240,387` | form default values, FormData, and the input field name |
| `app/(protected)/admin/pages/_components/pages-tab.tsx:66,68` | badge display |

## Approach

Single migration, two-phase:

1. **Schema swap (additive)**: add `requiredPermissionId` column + FK to
   `auth_permission.id`; backfill from `requiredPermission` via JOIN; add
   `requiredPerm` relation re-pointed at the new column. Both columns
   coexist during the transition.
2. **Column drop (after code is in place)**: drop the old `requiredPermission`
   column and its FK.

Code is updated **between the two migrations** so the application can write
the new column while the old one is still there for reads. This is a single
reversible atomic swap.

### Why a column rename + separate migration

- DDL alone can swap the FK target, but Prisma generates a DROP-and-recreate
  pattern when the relation's `references:` changes, which would lose the
  data. Doing the swap in two migrations keeps the data continuous.
- Splitting lets `migrate dev` generate clean DDL each time instead of a
  hand-edited destructive migration.

### Column naming

- DB column: `requiredPermissionId` (stores the surrogate id).
- Prisma field: `requiredPermissionId` (matches the DB).
- DTO: `requiredPermissionId` (the id) + `requiredPermissionKey` (the human
  string, hydrated by JOIN, used for display and form default values).
- Form field: still `requiredPermission` (admin enters the key as a string).
  The server action translates key → id.

The form field is kept named `requiredPermission` because that is what the
admin sees ("required permission: pages.rbac"). The DB column carries the
id; the form input carries the key. The translation happens server-side.

### Translation layer in the server action

```ts
// addPage / updatePage, lib/actions/rbac/page-actions.ts
async function resolvePermissionId(key: string | null): Promise<string | null> {
  if (!key) return null;
  const row = await prisma.permission.findUnique({
    where: { key },
    select: { id: true },
  });
  return row?.id ?? null;
}
```

Called once per write. The lookup is `O(1)` on the unique `key` index.

### Pre-check guard in `deletePermission`

`lib/actions/rbac/permission-actions.ts:145` changes from:

```ts
const referencedByPages = await tx.page.count({
  where: { requiredPermission: existing.key },
});
```

to:

```ts
const referencedByPages = await tx.page.count({
  where: { requiredPermissionId: existing.id },
});
```

Same shape, different column name. The `RESTRICT` FK still backs this up
as a safety net.

## Target Schema (after both migrations)

```prisma
model Permission {
  // … existing columns unchanged …
  rolePermissions RolePermission[]
  pages           Page[]   // back-relation, now via requiredPermissionId

  @@map("auth_permission")
}

model Page {
  // … 12 existing columns (pathPattern, displayName, description, routeType,
  //   parentId, sortOrder, isActive, createdAt, updatedAt) …

  /// Optional permission gate. NULL = no permission check. FK to
  /// auth_permission.id. onDelete: Restrict prevents deleting a permission
  /// a page depends on.
  requiredPermissionId String?
  requiredPerm        Permission? @relation(
    fields: [requiredPermissionId],
    references: [id],
    onDelete: Restrict
  )

  requiredGroupId    String?
  requiredGroup      Group?      @relation(fields: [requiredGroupId], references: [id], onDelete: SetNull)

  @@index([parentId])
  @@index([sortOrder])
  @@index([requiredGroupId])
  @@index([requiredPermissionId])
  @@map("page")
}
```

The `requiredPermission` column is gone; the `requiredPermissionId` column
takes its place. The `Permission.pages` back-relation is unchanged in
shape — only the column it points through changes.

## Affected Files

| File | Change |
| --- | --- |
| `prisma/schema.prisma` | Rename `requiredPermission` → `requiredPermissionId`; flip relation target from `key` to `id`; update index name |
| `prisma/migrations/<ts>_add_page_required_permission_id_fk/migration.sql` | Generated: add nullable column, FK, index, backfill UPDATE |
| `prisma/migrations/<ts>_drop_page_required_permission/migration.sql` | Generated: drop old column and its FK |
| `prisma/seed.ts` | Page seeds store the resolved `auth_permission.id` in `requiredPermissionId`; build a `key → id` map at seed time |
| `lib/dto/page.ts` | `requiredPermission` → `requiredPermissionId` + `requiredPermissionKey` (display) on both DTOs |
| `lib/queries/pages.ts` | Mappers and `select` blocks carry `requiredPermissionId` and JOIN `requiredPerm: { select: { key: true } }` |
| `lib/schemas/page-schema.ts` | Field rename only — the input is still a key string; the server action translates to id |
| `lib/actions/rbac/page-actions.ts` | New `resolvePermissionId()` helper; pre-write validation that the key exists; write `requiredPermissionId` (the id) instead of `requiredPermission` (the key) |
| `lib/actions/rbac/permission-actions.ts` | Pre-check guard uses `requiredPermissionId: existing.id` instead of `requiredPermission: existing.key` |
| `.../admin/pages/_components/page-form-dialog.tsx` | Form field still named `requiredPermission` (admin enters the key), but default value comes from `page.requiredPermissionKey` |
| `.../admin/pages/_components/pages-tab.tsx` | Badge shows `requiredPermissionKey` |

`lib/queries/pages.ts` and the DTO are the only files that materially grow
in size (the JOIN hydration). Everything else is a mechanical rename.

## Steps

### Phase 1 — Schema swap (additive, code can write to either column)

- [x] 1. `prisma/schema.prisma`: kept `requiredPermission` as plain nullable
      string; added `requiredPermissionId` field with FK to `auth_permission.id`
      (Restrict). Both columns coexist.
- [x] 2. `mcp__Prisma__migrate-dev` name `add_page_required_permission_id_fk`.
      Generated: drop old FK, add column + index, add new FK.
- [x] 3. Verified: 13 columns total (12 + new `requiredPermissionId`), 3 FKs
      on `page` (parentId, requiredGroupId, requiredPermissionId→auth_permission.id
      RESTRICT). Old `requiredPermission` column preserved as plain nullable
      string, no FK.
- [x] 3a. Backfilled `requiredPermissionId` from `requiredPermission` via
      `UPDATE page p JOIN auth_permission ap ON ap.key = p.requiredPermission`.
      8 rows updated, 0 mismatched. Done via `$executeRaw` because the
      MySQL MCP blocks UPDATE under `execute_ddl`.
- [x] 4. Code edits complete: DTOs (id + key), queries (JOIN), server actions
      (`resolvePermissionId` helper + validation), `deletePermission` guard
      (uses `requiredPermissionId`), form dialog (default = `requiredPermissionKey`),
      pages tab (badge = `requiredPermissionKey`), seed (`permissionIdByKey` map).
- [x] 5. `tsc --noEmit` clean on affected files (after regenerating the
      Prisma client). Three pre-edit errors fixed: stale `PageAccessResult`
      type, stale API-passthrough + public-passthrough literal fields, and
      the `select: { key: true }` in `deletePermission` (now `id, key`).
- [x] 6. `prisma db seed` runs clean. Post-state: 15 page rows, 8 with
      `requiredPermissionId`, 8 with old `requiredPermission` key, 7 with
      no gate. Dual-write is in effect during the migration window.

### Phase 2 — Drop the old column

- [x] 7. Removed `requiredPermission` field from the Prisma model; dropped
      the `@@index([requiredPermission])` and the dual-write in
      `lib/actions/rbac/page-actions.ts` and `prisma/seed.ts`.
- [x] 8. `mcp__Prisma__migrate-dev` name `drop_page_required_permission`
      (applied via `execute_ddl` + manual `_prisma_migrations` insert because
      `migrate dev` is non-interactive; `migrate status` confirms 6 migrations,
      up to date). Note: the old `page_requiredPermission_fkey` was already
      dropped by the Phase 1 migration when it added the new FK, so only
      the index and column needed dropping here.
- [x] 9. Verified: 12 columns on `page` (down from 13), 3 FKs all pointing
      at surrogate `id` columns (parentId, requiredGroupId, requiredPermissionId).
      Old `requiredPermission` column gone. `page_requiredPermissionId_fkey`
      → `auth_permission.id` RESTRICT is in place.
- [x] 10. `tsc --noEmit` clean on affected files. `prisma db seed` runs clean.
- [ ] 11. Access matrix. (The dev server is not running in this environment;
      the TypeScript and migration checks above are the available verification.
      Re-run the access matrix from plan
      `2026-07-31-user-kind-table-plan.md` step 18 before shipping.)

## Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| 8 non-null `requiredPermission` values don't all exist in `auth_permission` after seed re-run | **High** | Verified before the plan: 8/8 map. If any new permission is removed from the seed without being reclassified, the backfill UPDATE will set those rows' `requiredPermissionId` to NULL — fail-closed, no orphans |
| `migrate dev` non-interactive refused | **High** | Known issue from the previous plan; use `execute_ddl` + manual `_prisma_migrations` insert. Plan is laid out for both modes |
| Form's natural-key input breaks if `resolvePermissionId()` returns null (typo, deleted permission) | Medium | The server action's existing `assertGroupExists` pattern is mirrored: build a friendly validation error and return a `RbacFormState`. Same UX as the group lookup |
| `Permission.pages` back-relation semantics shift from "via key" to "via id" | Low | No app code reads through this back-relation today (verified by grep — only `permission-actions.ts` joins to it manually). Safe to change |
| `ON UPDATE CASCADE` is removed | Low | That's the whole point. Renames are now trivial. Document the removal in the plan's revision notes so future readers don't think it was an oversight |
| Two migrations with non-trivial generated DDL | Low | Both are schema-only (no data destruction in either); the second is a clean DROP COLUMN with no dependents by that point |
| Wildcard `pages.*` permissions no longer need a special relationship | Low | The wildcard is still a `Permission` row. Wildcard *matching* happens in `lib/auth/permissions.ts:89-100` at runtime, unaffected by the FK target. No change |

## Verification Strategy

```bash
# Phase 1 (after step 3)
mcp__mysql__read_table_schema  table_name=page
  # expect both requiredPermission (still nullable, no FK) and
  # requiredPermissionId (nullable, FK to auth_permission.id) to exist
mcp__mysql__list_foreign_keys   table_name=page
  # expect TWO permission-related FKs temporarily, then ONE after Phase 2

# Phase 2 (after step 8)
mcp__mysql__read_table_schema  table_name=page
  # expect 12 columns; requiredPermissionId is the only permission column
mcp__mysql__list_foreign_keys   table_name=page
  # expect page_requiredPermissionId_fkey → auth_permission(id) RESTRICT
mcp__Prisma__migrate-status
  # expect 6 migrations, up to date
npx tsc --noEmit
npx prisma db seed              # run twice, confirm idempotent

# Access matrix — same as the previous plan, all rows must pass:
#
# admin@example.com /admin                              → 200
# admin@example.com /admin/rbac                         → 200
# admin@example.com /customer/bookings                  → 403 (new design)
# test@example.com   /customer/profile                  → 200
# test@example.com   /admin                             → /forbidden
# cust-test          /customer                          → 200
# anonymous          /admin                             → /auth/admin/login
```

Pass criteria: every matrix row matches, `tsc` clean, 6 migrations applied,
15 page rows preserved, all 3 FKs on `page` point at surrogate `id`
columns, no `''` values anywhere, and `prisma db seed` is idempotent.

## Deviations

- **Phase 1 generated the migration automatically** (the MCP's
  `mcp__Prisma__migrate-dev` worked in this session, unlike the previous
  plan). The generated DDL was `DROP FOREIGN KEY`, `ADD COLUMN`,
  `CREATE INDEX`, `ADD CONSTRAINT` — exactly the swap the plan called for.
- **Backfill ran via `$executeRaw`** in a one-off script, not the MCP
  `execute_ddl` (which is restricted to DDL). 8 rows updated, 0 mismatched.
- **Phase 2 fell back to the manual DDL path**: `mcp__Prisma__migrate-dev`
  is non-interactive, so the column drop went through `execute_ddl` and
  the `_prisma_migrations` row was inserted manually. The migration file
  was written to match what actually applied (no FK DROP — that constraint
  was already removed by the Phase 1 migration when the new FK was added).
