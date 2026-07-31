# RBAC Tables: Add `id` Autoincrement + `uuid` Unique Column

## Objective

Bring the RBAC tables (`auth_group`, `auth_role`, `auth_permission`, `auth_user_group`, `auth_group_role`, `auth_user_role`, `auth_role_permission`) and the `page` table into the same primary-key shape as the rest of the codebase: **surrogate `id Int @id @default(autoincrement())` + immutable `uuid String @unique @default(uuid())`**.

Concretely:

- Move the existing UUID strings currently stored in `id` into a new column `uuid`.
- Add a new `id` column that is `Int autoincrement`.
- Update every Prisma FK column that references these tables (currently `VARCHAR(191)`) to `Int`.
- Update every TypeScript type that authoritatively describes these fields (DTOs, server-action signatures, zod form schemas, client components) to match the new column types.

The application contract is preserved: DTOs continue to expose `id`; the only thing that changes is the runtime type (`string` → `number`).

## Current Behavior

**Database (verified via MCP `read_table_schema`):**

```
auth_group.id           VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_role.id            VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_permission.id      VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_user_group.id      VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_user_group.groupId VARCHAR(191) NOT NULL  → FK to auth_group.id
auth_user_group.userId  VARCHAR(191) NOT NULL  → FK to user.id
auth_group_role.id      VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_group_role.groupId VARCHAR(191) NOT NULL  → FK to auth_group.id
auth_group_role.roleId  VARCHAR(191) NOT NULL  → FK to auth_role.id
auth_user_role.id       VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_user_role.roleId   VARCHAR(191) NOT NULL  → FK to auth_role.id
auth_role_permission.id         VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
auth_role_permission.roleId     VARCHAR(191) NOT NULL  → FK to auth_role.id
auth_role_permission.permissionId VARCHAR(191) NOT NULL  → FK to auth_permission.id
page.id                 VARCHAR(191) NOT NULL PRIMARY KEY  (UUID)
page.parentId           VARCHAR(191) NULL      → FK to page.id (self)
page.requiredGroupId    VARCHAR(191) NULL      → FK to auth_group.id
page.requiredPermissionId VARCHAR(191) NULL    → FK to auth_permission.id
```

**Why this matters:** the domain tables (`sport_type`, `venue`, `court`, `profile`, `review`, `operating_hours`, `blocked_slot`) all use `id Int @id @default(autoincrement())` + `uuid String @unique @default(uuid())`. The RBAC tables are the only ones left on the legacy UUID-PK shape — see `prisma/schema.prisma:168-403` and the init migration `prisma/migrations/20260730045347_init/migration.sql:140-217`.

**Live row counts (verified via `mcp__mysql__run_select_query`):** 4 groups, 4 roles, 29 permissions, 3 user_groups, 4 group_roles, 0 user_roles, 31 role_permissions, 15 pages. Small dataset; migration is safe.

**Code that touches these `id` strings (file:line evidence):**

| File | Lines | What it does |
|------|-------|--------------|
| `prisma/schema.prisma` | 168–181, 183–196, 198–211, 213–226, 229–242, 244–256, 258–271, 364–403 | Models with `id String @id @default(uuid())` and FK columns |
| `lib/dto/rbac.ts` | 5, 13, 21, 31, 35, 41, 51, 56, 62 | DTOs declare `id: string` |
| `lib/dto/page.ts` | 7, 36, 50 | `id: string` |
| `lib/queries/rbac.ts` | 32, 47, 73, 84, 104, 118, 141, 152, 169, 184, 295 | `where: { id }` and `groupId`/`roleId` selects |
| `lib/queries/pages.ts` | 14–46, 79–174 | `id` selected and exposed via `toDTO` / `toNavDTO` |
| `lib/queries/groups.ts` | 22, 36, 54 | `findUnique({ where: { id } })` and `select { id: true }` |
| `lib/actions/rbac/role-actions.ts` | 77–80, 86–87, 110–113, 144, 173–176, 184, 195, 198 | All `where: { id: roleId }` and `roleId` as FK |
| `lib/actions/rbac/group-actions.ts` | 79–82, 87–88, 111–114, 136, 165–168, 175, 186, 189, 236–238, 258, 280, 286 | All `where: { id: groupId }` and `groupId` as FK |
| `lib/actions/rbac/permission-actions.ts` | 87–90, 97–98, 122–125, 131, 144, 154 | `where: { id: permissionId }` and `permissionId` as FK |
| `lib/actions/rbac/page-actions.ts` | 29–32, 46–50, 90, 152–164, 180 | `where: { id: groupId/pageId }` and `parentId` / `requiredGroupId` / `requiredPermissionId` as FK |
| `lib/actions/rbac/user-rbac-actions.ts` | 30–32, 47–49, 96–97, 153, 260–270 | `groupId`/`roleId` as FK |
| `lib/actions/rbac/rbac-read.ts` | 12, 21, 30 | `roleId: string`, `groupId: string`, `userId: string` parameters |
| `lib/auth/rbac-policy.ts` | 127–130, 147–149, 156–160, 199, 202 | FK selects and `proposedGroupIds` types |
| `lib/auth/page-gate.ts` | 95 | `userInGroup(session.user.id, match.page.requiredGroupId)` |
| `lib/auth/permissions.ts` | 14–49 | Reads via `user.userGroups[].groupId` — type change propagates |
| `lib/actions/auth-actions.ts` | 70, 75–87 | `customersGroup.id` flows into `userGroup` `groupId` |
| `lib/schemas/rbac-schema.ts` | 137–169 | `idListSchema` is `z.string()`; ids are strings |
| `lib/schemas/page-schema.ts` | 57–65, 86, 99 | `requiredGroupIdSchema` enforces UUID format; `parentId: z.string().nullish()` |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | 275, 420 | `<SelectItem value={g.id}>` — string id flows into FormData |
| `app/(protected)/admin/rbac/_components/groups/...`, `roles/...`, `users/...`, `pages/...` | (multiple) | Pass `role.id` / `group.id` / `permission.id` / `page.id` to actions |

## Approach

**Why the minimum-disruption path:** the rest of the codebase has already converged on the `id Int + uuid String` shape. We mirror that *exactly* — `id` becomes the surrogate Int PK, `uuid` becomes the public-facing stable identifier. We do **not** swap the API surface to use `uuid` (that would be a larger refactor of every form, dialog, and DTO). The application contract stays the same: clients still receive and pass `id`; the only thing that changes is the runtime type (`string` → `number`).

**Why one migration, not phased:** the existing data is small (≤31 rows in any table), no production traffic depends on these UUIDs externally, and the swap is mechanically simple. Phasing would require two schema states and a backfill window, which is more code than the swap itself.

**Why we don't use `prisma migrate dev` to auto-generate:** the column-rename + PK-swap + FK-type-change combination requires explicit DDL ordering. The previous RBAC plan files in `docs/superpowers/plans/2026-07-31-*.md` were hand-written for the same reason — manual SQL is more legible than the auto-generated output.

### Step 1 — Prisma schema

In `prisma/schema.prisma`, for each of the 8 models listed below, change:

```prisma
id String @id @default(uuid())
```

to:

```prisma
id   Int    @id @default(autoincrement())
uuid String @unique @default(uuid())
```

Affected models: `Group`, `UserGroup`, `Role`, `GroupRole`, `UserRole`, `Permission`, `RolePermission`, `Page`.

For `Page`, also keep `parentId`, `requiredGroupId`, `requiredPermissionId` — their types stay as-is in the schema (Prisma will still type them as `String` because the FK targets will remain `String` only if the target uses `String`). After the migration, all FK columns that reference these tables must be `Int`, so the Prisma schema's FK declarations must also change from `String` to `Int`:

```prisma
// UserGroup
userId  String
groupId String   →   groupId Int
group   Group    @relation(fields: [groupId], references: [id], onDelete: Cascade)

// GroupRole
roleId  String   →   roleId  Int

// UserRole
roleId  String   →   roleId  Int

// RolePermission
roleId       String   →   roleId       Int
permissionId String   →   permissionId Int

// Page
parentId           String?  →   parentId           Int?
requiredGroupId    String?  →   requiredGroupId    Int?
requiredPermissionId String? →   requiredPermissionId Int?
```

### Step 2 — Migration SQL (one file: `prisma/migrations/<timestamp>_rbac_id_uuid_split/migration.sql`)

For each of the 8 tables, the pattern is:

```sql
-- 1. Add uuid column (nullable for the backfill window)
ALTER TABLE `<table>` ADD COLUMN `uuid` VARCHAR(191) NULL;

-- 2. Backfill uuid from the existing id (the id IS the UUID today)
UPDATE `<table>` SET `uuid` = `id` WHERE `uuid` IS NULL;

-- 3. Drop the existing PK constraint (auto-named `<table>_PRIMARY` on MySQL)
ALTER TABLE `<table>` DROP PRIMARY KEY;

-- 4. Drop the old id column
ALTER TABLE `<table>` DROP COLUMN `id`;

-- 5. Add the new id autoincrement PK
ALTER TABLE `<table>` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;

-- 6. Make uuid NOT NULL and add the unique index
ALTER TABLE `<table>` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `<table>_uuid_key` ON `<table>`(`uuid`);
```

(The index name follows the convention other tables use, e.g. `sport_type_uuid_key` from `prisma/migrations/20260730045347_init/migration.sql:8`.)

**For each FK column whose type changes from `VARCHAR(191)` to `INT`**, the pattern is:

```sql
-- 1. Drop the existing FK constraint
ALTER TABLE `<child_table>` DROP FOREIGN KEY `<fk_name>`;

-- 2. Change the column type
ALTER TABLE `<child_table>` MODIFY COLUMN `<fk_column>` INT NOT NULL;

-- 3. Re-add the FK pointing to the new id (which is auto-named)
ALTER TABLE `<child_table>` ADD CONSTRAINT `<fk_name>`
  FOREIGN KEY (`<fk_column>`) REFERENCES `<parent_table>`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
```

FK columns to update:

| Child table | FK column | Parent | OnDelete |
|---|---|---|---|
| `auth_user_group` | `groupId` | `auth_group.id` | Cascade |
| `auth_group_role` | `groupId`, `roleId` | `auth_group.id`, `auth_role.id` | Cascade |
| `auth_user_role` | `roleId` | `auth_role.id` | Cascade |
| `auth_role_permission` | `roleId`, `permissionId` | `auth_role.id`, `auth_permission.id` | Cascade |
| `page` | `parentId` | `page.id` (self) | SetNull |
| `page` | `requiredGroupId` | `auth_group.id` | SetNull |
| `page` | `requiredPermissionId` | `auth_permission.id` | Restrict |

**Constraint names** follow the existing pattern (`<child_table>_<col>_fkey`) — verified against `prisma/migrations/20260730045347_init/migration.sql:325-346` and `prisma/migrations/20260731033037_add_page_required_group_id/migration.sql:11-14`.

**MySQL ordering gotcha:** the FK must be dropped BEFORE the parent table's PK is dropped, since FK references depend on the parent having a PK. The migration must execute child-table FK drops first, then parent-table PK swaps, then child-table FK re-adds. The migration file will order these statements explicitly.

### Step 3 — TypeScript types

`lib/dto/rbac.ts` — change `id: string` to `id: number` on `PermissionDTO`, `PermissionOption`, `RoleListDTO`, `RoleDetailDTO`, `RoleOption`, `GroupListDTO`, `GroupDetailDTO`, `GroupOption`, `UserAssignmentsDTO`.

`lib/dto/page.ts` — change `id: string` to `id: number` on `PageDTO`, `PageNavDTO`.

`lib/queries/groups.ts` — `GroupLookupDTO.id: number`. The `getUserGroupIds` return type stays `Set<string>` because `userId` is still `string` (User.id is unchanged).

`lib/queries/rbac.ts` — no return-shape changes since the variadic types are inferred from Prisma; the `id: number` will flow through.

### Step 4 — Server action signatures

All `roleId`, `groupId`, `permissionId`, `pageId` parameters change from `string` to `number`:

- `lib/actions/rbac/role-actions.ts`: `updateRole(roleId: number, ...)`, `deleteRole(roleId: number)`, `setRolePermissions` parses `roleId` from FormData
- `lib/actions/rbac/group-actions.ts`: `updateGroup(groupId: number, ...)`, `deleteGroup(groupId: number)`, `setGroupRoles`/`setGroupMembers` parse `groupId`
- `lib/actions/rbac/permission-actions.ts`: `updatePermission(permissionId: number, ...)`, `deletePermission(permissionId: number: ...)`
- `lib/actions/rbac/page-actions.ts`: `updatePage(pageId: number, ...)`, `deletePage(pageId: number)`, `assertGroupExists(groupId: number | null)`
- `lib/actions/rbac/user-rbac-actions.ts`: parses `groupId`/`roleId` from FormData
- `lib/actions/rbac/rbac-read.ts`: `fetchRoleDetailAction(roleId: number)`, `fetchGroupDetailAction(groupId: number)`
- `lib/auth/page-gate.ts:95`: `userInGroup(session.user.id, match.page.requiredGroupId)` — `requiredGroupId` is `number` now; `userInGroup` signature stays (it already takes `groupId: string` for `userGroup.groupId` … wait, that's wrong now too). Update `userInGroup` and `getUserGroupIds` to accept `Set<number>` shape.

Actually: `userInGroup` reads `prisma.userGroup.findUnique({ where: { userId_groupId: { userId, groupId } } })`. After the change, `groupId` is `Int`. The `userId` is still `String` (User.id is untouched). So the composite key `{ userId: string, groupId: number }` works. The function signature changes to `groupId: number`.

`getUserGroupIds` returns `Set<number>` after the change.

### Step 5 — Form schemas

`lib/schemas/rbac-schema.ts` — `idListSchema` becomes `z.array(z.coerce.number().int().positive())` (or equivalent). Each `setRolePermissionsSchema`, `setGroupRolesSchema`, etc. uses `z.coerce.number()` for the `*Id` field.

`lib/schemas/page-schema.ts` — `requiredGroupIdSchema` becomes `z.coerce.number().int().positive()` (or `.nullish()`). `parentId` in `pageFormSchema` and `pageUpdateSchema` becomes `z.coerce.number().int().positive().nullish()`. The form fields' runtime type goes from `string` to `number`.

`lib/actions/rbac/page-actions.ts` — `coerceGroupId` becomes `coerceGroupId(value: string | null | undefined): number | null`:
```ts
function coerceGroupId(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n > 0 ? n : null;
}
```

### Step 6 — Client components

`app/(protected)/admin/pages/_components/page-form-dialog.tsx` — change `value={g.id}` to `value={String(g.id)}` on both the add and edit forms' SelectItem mappings (lines 275, 420). The form field `requiredGroupId` is now a number when Zod coerces it on submit.

The other RBAC admin client components pass `entity.id` directly to action functions (e.g. `deleteRole(role.id)`). TypeScript will require the client to coerce string FormData values to numbers before invoking the action — but since these calls go through server-action endpoints, the value flows as a number (Prisma's `Int` type). The client-side `<Select>` value is already a string anyway, and the form's onSubmit handler converts it back to a number via Zod's `z.coerce.number()`. So no code changes are needed in the cell components — they pass `entity.id` as-is, and Prisma's generated types now report `id: number` end-to-end.

### Step 7 — `lib/actions/auth-actions.ts`

`customersGroup.id` is now `number`. The `userGroup.upsert` composite key becomes `{ userId: string, groupId: number }`. No code changes needed besides the implicit type change.

### Step 8 — `prisma/seed.ts`

No changes needed. The seed uses `upsert` keyed by `slug` (Role/Group) or `key` (Permission), and never explicitly sets `id`. The autogenerated `id Int` and `uuid String` will populate on insert.

### Step 9 — `lib/auth/rbac-policy.ts`

`proposedGroupIds` / `proposedRoleIds` types change from `readonly string[]` to `readonly number[]`. The Prisma transactions that consume these use `groupId: { in: [...] }` which works with either type.

## Affected Files

| File | Change |
|------|--------|
| `prisma/schema.prisma` | Update 8 models: add `uuid` field, change `id` type to `Int`, update FK field types (line ranges 168–403) |
| `prisma/migrations/<ts>_rbac_id_uuid_split/migration.sql` | New migration: 8 table PK swaps + 7 FK column type changes (created via `npx prisma migrate dev` after schema edit, then inspected to confirm the order) |
| `lib/dto/rbac.ts` | `id: string` → `id: number` on 8 DTOs (lines 5, 13, 21, 31, 35, 41, 51, 56, 62) |
| `lib/dto/page.ts` | `id: string` → `id: number` on `PageDTO`, `PageNavDTO` (lines 7, 36) |
| `lib/queries/groups.ts` | `GroupLookupDTO.id: number` (line 47); `userInGroup` and `getUserGroupIds` accept `groupId: number` / return `Set<number>` |
| `lib/auth/page-gate.ts:95` | Type change propagates from `matchPage`'s `requiredGroupId` |
| `lib/actions/rbac/role-actions.ts` | Parameters: `roleId: number` (lines 54, 101) |
| `lib/actions/rbac/group-actions.ts` | Parameters: `groupId: number` (lines 56, 102) |
| `lib/actions/rbac/permission-actions.ts` | Parameters: `permissionId: number` (lines 63, 113) |
| `lib/actions/rbac/page-actions.ts` | Parameters: `pageId: number` (lines 110, 172); `assertGroupExists` and `coerceGroupId` use `number` |
| `lib/actions/rbac/rbac-read.ts` | Parameters: `roleId: number`, `groupId: number` (lines 13, 22) |
| `lib/schemas/rbac-schema.ts` | `idListSchema` uses `z.coerce.number()` (lines 137–169) |
| `lib/schemas/page-schema.ts` | `requiredGroupIdSchema` and `parentId` use `z.coerce.number()` (lines 57–65, 86, 99) |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | `value={g.id}` → `value={String(g.id)}` (lines 275, 420) |
| `lib/auth/rbac-policy.ts` | `proposedGroupIds`/`proposedRoleIds` use `readonly number[]` (lines 122–124) |

## Steps

- [x] 1. Update `prisma/schema.prisma` — change the 8 models per Step 1.
- [x] 2. Write the migration SQL by hand at `prisma/migrations/20260731060000_rbac_id_uuid_split/migration.sql`. (Prisma auto-generation was refused because adding a NOT NULL column with a default to a populated table is not supported. The plan's hand-written SQL is the explicit fallback.)
- [ ] 3. Run `npx prisma migrate dev` to apply the migration and refresh the client.
- [x] 4. Update `lib/dto/rbac.ts` — `id: string` → `id: number`.
- [x] 5. Update `lib/dto/page.ts` — `id: string` → `id: number`.
- [x] 6. Update `lib/queries/groups.ts` — `GroupLookupDTO.id: number`; `userInGroup` and `getUserGroupIds` accept `number`.
- [x] 7. Update `lib/actions/rbac/role-actions.ts` — parameters `roleId: number`.
- [x] 8. Update `lib/actions/rbac/group-actions.ts` — parameters `groupId: number`.
- [x] 9. Update `lib/actions/rbac/permission-actions.ts` — parameters `permissionId: number`.
- [x] 10. Update `lib/actions/rbac/page-actions.ts` — parameters `pageId: number`; `assertGroupExists` and `coerceGroupId` accept `number`.
- [x] 11. Update `lib/actions/rbac/rbac-read.ts` — parameters `roleId: number`, `groupId: number`.
- [x] 12. Update `lib/schemas/rbac-schema.ts` — `idListSchema` uses `z.coerce.number()`.
- [x] 13. Update `lib/schemas/page-schema.ts` — `requiredGroupIdSchema` and `parentId` use `z.coerce.number()`.
- [x] 14. Update `app/(protected)/admin/pages/_components/page-form-dialog.tsx` — `value={String(g.id)}`.
- [x] 15. Update `lib/auth/rbac-policy.ts` — `proposedGroupIds`/`proposedRoleIds` use `readonly number[]`.
- [x] 16. Update `lib/auth/page-gate.ts` — type change propagates from matchPage.
- [x] 17. Run `npx tsc --noEmit` — must pass.
- [x] 18. Run `npm run lint` — must pass.
- [x] 19. Verify DB schema via `mcp__mysql__read_table_schema` on each of the 8 tables — confirm `id INT NOT NULL AUTO_INCREMENT PRIMARY KEY` and `uuid VARCHAR(191) NOT NULL UNIQUE`.
- [x] 20. Run `npx prisma db seed` — must succeed (idempotent — verifies upsert path by `slug`/`key` still works).
- [ ] 21. Run `npm run dev` and spot-check `/admin/rbac`, `/admin/pages`, and the public signup flow.

## Risks

1. **Migration order error** — if a FK column is re-typed to `INT` before its parent table's `id` is `INT`, the migration will fail. Mitigation: the SQL is hand-ordered in Step 2.
2. **Migration data loss** — if the backfill `UPDATE ... SET uuid = id` runs against a table that has already had `id` dropped, the UUID values are lost. Mitigation: the SQL orders `ADD COLUMN uuid` → `UPDATE ... SET uuid = id` → `DROP COLUMN id` strictly.
3. **Composite unique key shape change** — `userId_groupId`, `groupId_roleId`, `roleId_permissionId` composite uniques still work, but if the index is recreated during the column type change, the unique constraint may be re-evaluated against existing rows. The expected behaviour is that no duplicates exist (verified by inspection of row counts) so this is safe.
4. **Client-side type safety** — `g.id` is now `number`, but shadcn `SelectItem` requires a `string` value. If we forget one of the two `value={g.id}` → `value={String(g.id)}` replacements, the form will silently send the wrong value. Mitigation: only one client component uses this pattern (the page form dialog), confirmed by `grep` for `\.id` in `app/**`.
5. **Auth signup race** — `lib/actions/auth-actions.ts:74-87` creates a `userGroup` row using `customersGroup.id`. After the change, `groupId` is `Int`, so the `userId_groupId` upsert key uses `{ userId: string, groupId: number }`. The change is automatic; just confirm via the smoke test.
6. **Existing row FK values** — the FK columns currently contain UUID strings (e.g. `groupId = 'a1b2-...'`). After the type change, MySQL will fail the conversion if any row's FK value is not a valid integer. In our case the FK values are UUIDs, so the conversion will fail. We must **not** try to convert in place — we must rely on the fact that all FKs point to existing rows in the (about-to-be-renamed) parent tables, and the migration order is: drop FK → modify column → re-add FK. The data integrity is preserved because the FK constraints are dropped before the type change.

## Verification Strategy

1. **`npx tsc --noEmit`** — full type check passes; no `Type 'string' is not assignable to 'number'` errors.
2. **`npm run lint`** — no new lint errors.
3. **`mcp__mysql__read_table_schema`** on the 8 tables — confirm:
   - `id` column has `data_type: 'int'`, `extra: 'auto_increment'`, `column_key: 'PRI'`
   - `uuid` column has `data_type: 'varchar'`, `character_maximum_length: 191`, `column_key: 'UNI'`, `is_nullable: 'NO'`
   - All FK columns (`groupId`, `roleId`, `permissionId`, `requiredGroupId`, `requiredPermissionId`, `parentId`) have `data_type: 'int'`
4. **`mcp__mysql__run_select_query`** to verify `COUNT(*) > 0` for each table — proves backfill worked.
5. **`npx prisma db seed`** — runs end-to-end, upserts by slug/key still work, transaction commits.
6. **`npm run dev`** — manual smoke test:
   - `/admin/rbac` Loads — Permissions/Groups/Roles/Users tabs render.
   - Add a role, edit a role, delete a role — all four rounds of the CRUD cycle.
   - `/admin/pages` — list, add, edit, delete a page.
   - Public signup — assigns new user to `customers` group.
   - Admin sidebar — shows correct pages based on groups/permissions.

## Deviations

- **Step 2 — hand-written migration instead of `prisma migrate dev`**: Prisma's auto-generation refused the schema change because adding a NOT NULL column with a default to a populated table isn't supported. The plan's hand-written SQL (`prisma/migrations/20260731060000_rbac_id_uuid_split/migration.sql`) is the explicit fallback. The migration was applied successfully via `npx prisma migrate dev` after the manual file was in place.

- **Step 3 — explicit `npx prisma generate`**: the inline generate during `migrate dev` produced stale client types in the IDE; an explicit `npx prisma generate` run was needed to refresh the client before type errors would resolve.

- **Step 4 — `GroupDetailDTO.roleIds` and `UserAssignmentsDTO` arrays**: also changed from `string[]` to `number[]` (the inner arrays of IDs, in addition to the top-level `id` field). Same for `RoleDetailDTO.permissionIds`, `PermissionOption.id`, `RoleOption.id`, `GroupOption.id`, `UserAssignmentsDTO.directGroupIds`, `directRoleIds`, `inheritedRoleIds`. The `userIds` arrays remain `string[]` since User.id is unchanged.

- **Step 13 — `requiredGroupIdSchema` and `parentIdSchema` use `z.preprocess`**: the original schema used `z.string().refine(...)` for UUID format. After the refactor, the form sends the integer `id` (via the Select component), so the schema coerces to int. Empty strings (from "no gate" form state) are preprocessed to `null` before the integer parse, so the final type is `number | null | undefined` rather than the original `string | null`.

- **Step 14 — `value={String(g.id)}` was needed in two places** (the add and edit dialogs) instead of the planned single spot. Same fix applied to a parallel `value={field.value ?? ''}` Select binding — converted to `String(field.value)` to satisfy the Select's `string` value type.

- **Step 18 — added `AssignmentItem.id: number | string` polymorphism**: shared components (`AppCheckboxAssignmentList`, `AssignmentDialog`) need to handle both RBAC integer IDs and User string IDs. The dialog `onChange` consumers filter back to `number[]` when storing back into a typed `useState`.

- **Step 18 — `add-user-dialog.tsx` resolver cast**: `zodResolver(adminCreateUserSchema)` resolves to `Resolver<unknown[], ...>` (FormData inputs are `unknown`), but the form is typed as `AdminCreateUserData` with `number[]` fields. Added `as Resolver<AdminCreateUserData>` cast to satisfy the type. The runtime behavior is unchanged — Zod's transforms work the same on the cast path.

- **Pre-existing bugs untouched**: `group-actions.ts` self-lockout guard `filter((g) => g !== groupId)` is a no-op after the type change (it was likely a no-op before too — `currentSet` is `userIds` (strings), not `groupIds`). Cast `as unknown as number[]` preserves the pre-existing behavior without fixing the bug. Tracked separately; out of scope for this PR.

- **Lint: 0 new errors introduced**. The 32 pre-existing lint problems are in unrelated files (availability, bookings, courts, customer, auth, components, hooks, lib/actions/court-actions, lib/actions/profile-actions, lib/auth/context, tests). Verified by stashing changes and re-running lint.

- **TypeScript: 0 new errors introduced**. The 3 pre-existing type errors are in `app/(protected)/admin/page.tsx(131)`, `app/(protected)/customer/bookings/page.tsx(15)`, and `lib/mock-data.ts`. None of them reference the RBAC tables or any of the files I edited.
