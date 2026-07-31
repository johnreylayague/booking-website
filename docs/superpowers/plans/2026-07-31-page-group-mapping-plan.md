# Page → Group Mapping (Schema Design)

## Objective

Let an admin restrict a page to specific groups, so only members of the listed
groups can reach that URL.

Today a page is gated by a permission key and a user-kind string. There is no way
to say "only the `super-admins` group may open `/admin/rbac`". This plan adds that
capability at the **database schema layer only**.

**Scope of this plan: schema design.** Prisma models, the migration, and the seed.
DTO / query / gate / UI wiring is explicitly out of scope and will be a separate
plan.

## Visual Overview

### Before → After

```
BEFORE                                    AFTER

  page                                      page
   │ parentId                                │ parentId
   └──▶ page   (self, always NULL)           └──▶ page   (self, kept for sub-pages)
                                             │
  auth_group                                 └──▶ auth_page_group ──▶ auth_group
   ├──▶ auth_group_role ──▶ ...                                        │
   └──▶ auth_user_group ──▶ user                                       ├──▶ auth_group_role ──▶ ...
                                                                       └──▶ auth_user_group ──▶ user

  page and auth_group: NO connection        page and auth_group: real FK
  9 tables                                  10 tables
```

### Change ledger

```
┌─ CREATE ★ ────────────────────────────────────────────────────────┐
│   auth_page_group                                                 │
│   ─────────────────────────────────────────────────────────────   │
│   id         VARCHAR(191)   PK                                    │
│   pageId     VARCHAR(191)   FK → page.id         CASCADE          │
│   groupId    VARCHAR(191)   FK → auth_group.id   CASCADE          │
│   createdAt  DATETIME(3)    DEFAULT now()                         │
│   ─────────────────────────────────────────────────────────────   │
│   UNIQUE (pageId, groupId) · INDEX (pageId) · INDEX (groupId)     │
└───────────────────────────────────────────────────────────────────┘

┌─ MODIFY — relation only, NO ALTER TABLE ──────────────────────────┐
│   page         12 cols  →  12 cols   + pageGroups PageGroup[]     │
│   auth_group    6 cols  →   6 cols   + pageGroups PageGroup[]     │
└───────────────────────────────────────────────────────────────────┘

┌─ UNTOUCHED — 7 tables ────────────────────────────────────────────┐
│   user · auth_role · auth_permission · auth_user_group            │
│   auth_user_role · auth_group_role · auth_role_permission         │
└───────────────────────────────────────────────────────────────────┘
```

### Full ERD after the change

```
                              user
                        ┌───────┴───────┐
            auth_user_group        auth_user_role
                  │                       │
              auth_group                  │
        ┌─────────┼─────────┐             │
        │         │         │             │
auth_page_group   │  auth_group_role      │
        │         │         │             │
        │         │         └──────┬──────┘
        │         │            auth_role
        │         │                │
        │         │       auth_role_permission
        │         │                │
        │         │         auth_permission
        │         │                 ▲
      page ◀──────┘                 ┆ soft string match, no FK
        │  requiredPermission ┄┄┄┄┄┄┘  (wildcards make a FK impossible)
        │
        └─▶ page   parentId, sub-pages
```

### Column-level map with every connection

```
                          ┌───────────────────────────┐
                          │  user                     │
                          ├───────────────────────────┤
                          │  id            PK  ◀──┐   │
                          │  email         UNI    │   │
                          │  name                 │   │
                          │  emailVerified        │   │
                          │  image                │   │
                          │  createdAt/updatedAt  │   │
                          └───────────────────────┼───┘
                    ┌─────────────────────────────┴────────────┐
                    │ userId                         userId    │
        ┌───────────▼──────────────┐        ┌──────────────────▼───────────┐
        │  auth_user_group         │        │  auth_user_role              │
        ├──────────────────────────┤        ├──────────────────────────────┤
        │  id            PK        │        │  id            PK            │
        │  userId        FK ───────┘        │  userId        FK ───────────┘
        │  groupId       FK ───┐            │  roleId        FK ───────────┐
        │  createdAt           │            │  createdAt                   │
        │  UQ(userId,groupId)  │            │  UQ(userId,roleId)           │
        └──────────────────────┼────────────┘                              │
                               │                                           │
                    ┌──────────▼────────────────┐                          │
                    │  auth_group               │                          │
                    ├───────────────────────────┤                          │
                    │  id            PK  ◀──┬───┼──┐                       │
                    │  slug          UNI    │   │  │                       │
                    │  name          UNI    │   │  │                       │
                    │  description          │   │  │                       │
                    │  createdAt/updatedAt  │   │  │                       │
                    └───────────────────────┼───┘  │                       │
              ┌─────────────────────────────┘      │                       │
              │ groupId                            │ groupId               │
  ┌───────────▼──────────────┐        ┌────────────▼─────────────┐         │
  │  auth_group_role         │        │ ★ auth_page_group        │         │
  ├──────────────────────────┤        ├──────────────────────────┤         │
  │  id            PK        │        │  id            PK        │         │
  │  groupId       FK ───────┘        │  groupId       FK ───────┘         │
  │  roleId        FK ───────┐        │  pageId        FK ───────┐         │
  │  createdAt               │        │  createdAt               │         │
  │  UQ(groupId,roleId)      │        │  UQ(pageId,groupId)      │         │
  └──────────────────────────┘        └──────────────────────────┼─────────┘
                               │                                 │         │
                    ┌──────────▼──────────────┐                  │         │
                    │  auth_role              │◀─────────────────┼─────────┘
                    ├─────────────────────────┤   roleId         │
                    │  id            PK       │                  │
                    │  slug          UNI      │                  │
                    │  name          UNI      │                  │
                    │  description            │                  │
                    │  createdAt/updatedAt    │                  │
                    └──────────┬──────────────┘                  │
                               │ roleId                          │
                  ┌────────────▼─────────────┐                   │
                  │  auth_role_permission    │                   │
                  ├──────────────────────────┤                   │
                  │  id            PK        │                   │
                  │  roleId        FK ───────┘                   │
                  │  permissionId  FK ───────┐                   │
                  │  createdAt               │                   │
                  │  UQ(roleId,permissionId) │                   │
                  └──────────────────────────┼───┐               │
                                             │   │               │
                  ┌──────────────────────────▼───┼───┐           │
                  │  auth_permission             │   │           │
                  ├──────────────────────────────┤   │           │
                  │  id            PK            │   │           │
                  │  key           UNI  ◀┄┄┄┄┄┄┄┄┼┄┐ │           │
                  │  resource                    │ ┆ │           │
                  │  action                      │ ┆ │           │
                  │  createdAt                   │ ┆ │           │
                  └──────────────────────────────┘ ┆ │           │
                                                   ┆ │           │
                  ┌────────────────────────────────┆─┼───────────▼───┐
                  │  page                          ┆ │               │
                  ├────────────────────────────────┆─┼───────────────┤
                  │  id                 PK  ◀──────┆─┼───────────────┘
                  │  pathPattern        UNI        ┆ │      ▲
                  │  displayName                   ┆ │      │
                  │  description                   ┆ │      │
                  │  requiredPermission ┄┄┄┄┄┄┄┄┄┄┄┘ │      │ parentId
                  │  requiredUserKind              (no FK)  │  self
                  │  routeType                             │
                  │  parentId           FK ────────────────┘
                  │  sortOrder          IDX
                  │  isActive
                  │  createdAt/updatedAt
                  └──────────────────────────────────────────┘

  ──▶  real FK, ON DELETE CASCADE
  ┄┄▶  soft string match, no FK (wildcards make one impossible)
  ★    new table
```

### Every connection, listed

| # | From | Column | To | Column | Type |
| - | ---- | ------ | -- | ------ | ---- |
| 1 | `auth_user_group` | `userId` | `user` | `id` | FK cascade |
| 2 | `auth_user_group` | `groupId` | `auth_group` | `id` | FK cascade |
| 3 | `auth_user_role` | `userId` | `user` | `id` | FK cascade |
| 4 | `auth_user_role` | `roleId` | `auth_role` | `id` | FK cascade |
| 5 | `auth_group_role` | `groupId` | `auth_group` | `id` | FK cascade |
| 6 | `auth_group_role` | `roleId` | `auth_role` | `id` | FK cascade |
| 7 | `auth_role_permission` | `roleId` | `auth_role` | `id` | FK cascade |
| 8 | `auth_role_permission` | `permissionId` | `auth_permission` | `id` | FK cascade |
| ★9 | `auth_page_group` | `pageId` | `page` | `id` | **FK cascade — new** |
| ★10 | `auth_page_group` | `groupId` | `auth_group` | `id` | **FK cascade — new** |
| 11 | `page` | `parentId` | `page` | `id` | FK set-null (self) |
| — | `page` | `requiredPermission` | `auth_permission` | `key` | **string only, no FK** |

11 real foreign keys after the change, up from 9. One deliberate soft link.

### Traversal — what a request actually walks

```
admin@example.com
  └─ auth_user_group ─────▶ administrators
                              ├─ auth_group_role ──▶ admin role
                              │                        └─ auth_role_permission ──▶ pages.*, admin.access, rbac.*
                              └─ auth_page_group ───▶ /admin/rbac, /admin/pages   ★ new branch
```

One node — `auth_group` — forks into **capabilities** (left) and **pages** (right).
That fork is the entire design.

### `page` table — every column preserved

```
page  (12 columns, unchanged)
┌────────────────────┬──────────────────┬──────┬─────┬──────────────────────┐
│ Column             │ Type             │ Null │ Key │ Default              │
├────────────────────┼──────────────────┼──────┼─────┼──────────────────────┤
│ id                 │ varchar(191)     │ NO   │ PRI │ —                    │
│ pathPattern        │ varchar(191)     │ NO   │ UNI │ —                    │
│ displayName        │ varchar(191)     │ NO   │     │ —                    │
│ description        │ varchar(191)     │ YES  │     │ NULL                 │
│ requiredPermission │ varchar(191)     │ YES  │     │ NULL                 │
│ requiredUserKind   │ varchar(191)     │ YES  │     │ NULL   (deferred)    │
│ routeType          │ enum('UI','API') │ NO   │     │ 'UI'                 │
│ parentId           │ varchar(191)     │ YES  │ MUL │ NULL   (kept)        │
│ sortOrder          │ int              │ NO   │ MUL │ 0                    │
│ isActive           │ tinyint(1)       │ NO   │     │ 1                    │
│ createdAt          │ datetime(3)      │ NO   │     │ current_timestamp(3) │
│ updatedAt          │ datetime(3)      │ NO   │     │ —                    │
└────────────────────┴──────────────────┴──────┴─────┴──────────────────────┘
                                                      no ADD · no DROP · no ALTER
```

### The two access axes

```
WHAT you can do   →  user ──▶ group ──▶ role ──▶ permission
WHERE you can go  →  user ──▶ group ──▶ page
                              ▲
                              └── single lever: one group assignment grants both
```

### Semantics, with example rows

```
auth_page_group
┌──────────────────────┬─────────────────┐
│ pageId → page        │ groupId → group │
├──────────────────────┼─────────────────┤
│ /admin/rbac          │ super-admins    │  ← only super-admins
│ /admin/pages         │ super-admins    │
│ /admin/bookings      │ administrators  │  ┐ two rows on one page
│ /admin/bookings      │ staff-team      │  ┘ = OR (either group passes)
└──────────────────────┴─────────────────┘

/admin/courts → 0 rows → unrestricted by group; kind + permission gates still apply
```

### Migration footprint

```
CREATE TABLE ........ 1        rows backfilled ...... 0
ADD CONSTRAINT ...... 2        rows modified ........ 0
DROP COLUMN ......... 0        rows lost ............ 0
ALTER TABLE page .... 0        destructive ops ...... 0
```

## Current Behavior

### The RBAC graph is fully FK-enforced

`user` reaches `auth_permission` through two paths, both of which terminate at a
role:

```
user ──auth_user_group──> auth_group ──auth_group_role──> auth_role ──auth_role_permission──> auth_permission
  └────────────────────── auth_user_role ───────────────────┘  (direct override)
```

- `prisma/schema.prisma:145-269` — the eight RBAC models
- `lib/auth/permissions.ts:11-73` — `getUserPermissions()` walks both paths and
  dedupes into a flat `PermissionString[]`
- `lib/auth/permissions.ts:89-100` — `hasPermission()` supports wildcards
  (`pages.*` satisfies `pages.rbac`)

Verified live data:

| Role | Permissions |
| ---- | ----------- |
| `super-admin` | `admin.access, staff.access, pages.*, rbac.*, users.*, bookings.*, settings.*, reports.view, customers.view, profile.*` |
| `admin` | same, minus `staff.access` |
| `staff` | `staff.access, bookings.view, bookings.update, customers.view, profile.view, profile.update` |
| `customer` | `profile.view, profile.update, bookings.view, bookings.create` |

Groups → roles: `administrators`→admin (1 member), `customers`→customer (1
member), `staff-team`→staff (0), `super-admins`→super-admin (0).
`auth_user_role` has **zero rows** — nobody uses the direct path.

### `page` is NOT part of the RBAC graph

`page` has exactly one foreign key, and it points at itself:

- `prisma/schema.prisma:383` — `page_parentId_fkey` → `page.id`
- No FK exists between `page` and any `auth_*` table (verified via
  `get_all_tables_relationships`)

The link to RBAC is a **runtime string comparison**, not a relation:

```
page.requiredPermission  =  "pages.rbac"   ┐
                                           ├─ compared as strings
auth_permission.key      =  "pages.rbac"   ┘   in lib/auth/permissions.ts:89-100
```

### How a request is gated today

```
GET /admin/rbac
  └─ proxy.ts:12                      sets x-pathname request header
       └─ proxy.ts:25-49              cookie-only check, redirect to login if absent
            └─ app/(protected)/layout.tsx:20-22   reads x-pathname, calls requirePageAccess()
                 └─ lib/auth/page-gate.ts:37      matchPage() — exact, then glob
                      └─ lib/auth/page-access.ts:15-34, :43-48   specificity-ordered pattern scan
                 └─ page-gate.ts:41-47   no row + protected prefix → redirect /forbidden
                 └─ page-gate.ts:85-87   no session → /auth/login?callbackUrl=
                 └─ page-gate.ts:90-96   KIND gate — computeUserKind vs requiredUserKind
                 └─ page-gate.ts:99-104  PERM gate — user permissions vs requiredPermission
```

Two gates today: **kind** and **permission**. No group gate exists.

### `page` column usage (verified against all 15 live rows)

| Column | Non-null rows | Read for logic |
| ------ | ------------- | -------------- |
| `id` | 15/15 | yes — PK |
| `pathPattern` | 15/15 | yes — `page-access.ts:19,28` |
| `displayName` | 15/15 | yes — `admin-sidebar.tsx:64` |
| `description` | 0/15 | no — echoed into the edit form only |
| `requiredPermission` | 9/15 | yes — `page-gate.ts:99-104` |
| `requiredUserKind` | 13/15 | yes — `page-gate.ts:90-96` |
| `routeType` | 15/15 | branch exists at `page-gate.ts:64-82` but is unreachable |
| `parentId` | **0/15** | no — nothing reads or writes it |
| `sortOrder` | 15/15 | yes — `orderBy` in `pages.ts:83,93` |
| `isActive` | 15/15 | yes — `where` in `pages.ts:73` |
| `createdAt` / `updatedAt` | 15/15 | no — audit only |

`parentId` is NULL on every row because the form never sends it — the `fd.set(…)`
lists at `page-form-dialog.tsx:105-112` and `:122-128` omit it, even though
`page-actions.ts:25,52,79,106` would store it. **Decision: keep the column.** It is
the natural key for sub-pages and sidebar nesting, and wiring it up is cheap.

## Approach

Add one join table, `auth_page_group`, linking `page` to `auth_group`.

### Why `page → auth_group` and not `page → auth_role`

- Group membership is **one hop** from the user (`auth_user_group`), so the access
  check is a single cheap query. Routing through roles would be two hops.
- The two axes stay clean: **roles answer "what can you do"**, **groups answer
  "where do you belong"**. Pages are placement, so they belong on the group axis.
- Group membership becomes the single lever an admin pulls: add a user to
  `administrators` and they inherit that group's roles *and* that group's pages in
  one action.

### Why a join table and not a column on `page`

The relationship is many-to-many — one page may be open to several groups, one
group may own many pages. A `page.requiredGroupId` column would allow only one
group per page and would need a schema change the first time a page needs two.

### Semantics: empty means unrestricted

| Rows in `auth_page_group` for a page | Meaning |
| ------------------------------------ | ------- |
| 0 | No group restriction. Existing kind/permission gates apply unchanged. |
| N ≥ 1 | User must belong to at least one of those N groups, **in addition to** passing the existing gates. |

Chosen because all 15 existing rows start with zero group rows and therefore keep
working with **no backfill and no lockout risk**. The alternative (empty = nobody)
would lock every user out of every page the moment the migration lands, unless all
15 rows are backfilled in the same transaction.

The group list is an extra **AND** restriction, never a replacement — so adding a
group can never accidentally widen access.

### Alternatives rejected

| Alternative | Why rejected |
| ----------- | ------------ |
| FK `page.requiredPermission` → `auth_permission.key` | The column stores wildcards (`pages.*`, `users.*`) which are patterns, not rows. A FK would forbid exactly the values that make the system usable. |
| Drop `requiredUserKind` now, replace with groups | 5 rows are gated by kind alone (`/auth`, `/admin`, `/staff`, `/customer`, `/customer/bookings`). Dropping it opens `/admin` to any logged-in user. Deferred by explicit decision. |
| Drop `parentId` | Needed for sub-pages. Keeping it. |
| Composite PK `(pageId, groupId)` | Every other join table in this schema uses a surrogate `id` + `@@unique([a,b])`. Consistency wins. |

## Affected Files

| File | Change |
| ---- | ------ |
| `prisma/schema.prisma` | Add `PageGroup` model; add `pageGroups PageGroup[]` back-relation to `Page` and `Group` |
| `prisma/migrations/<ts>_add_page_group/migration.sql` | Generated — one `CREATE TABLE` + two `ADD CONSTRAINT` |
| `prisma/seed.ts` | Optional demo rows so a fresh DB shows the feature working |

No existing column is added, altered, or dropped. No data is backfilled.

## Target Schema

```prisma
model PageGroup {
  id        String   @id @default(uuid())
  pageId    String
  groupId   String
  createdAt DateTime @default(now())

  page  Page  @relation(fields: [pageId],  references: [id], onDelete: Cascade)
  group Group @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@unique([pageId, groupId])
  @@index([pageId])
  @@index([groupId])
  @@map("auth_page_group")
}
```

Back-relations:

```prisma
model Page {
  // … all 12 existing columns unchanged, parentId included …
  parent     Page?       @relation("PageHierarchy", fields: [parentId], references: [id], onDelete: SetNull)
  children   Page[]      @relation("PageHierarchy")
  pageGroups PageGroup[]   // NEW
}

model Group {
  // … all 6 existing columns unchanged …
  userGroups UserGroup[]
  groupRoles GroupRole[]
  pageGroups PageGroup[]   // NEW
}
```

### Expected migration SQL

```sql
CREATE TABLE auth_page_group (
  id        VARCHAR(191) NOT NULL,
  pageId    VARCHAR(191) NOT NULL,
  groupId   VARCHAR(191) NOT NULL,
  createdAt DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE INDEX auth_page_group_pageId_groupId_key (pageId, groupId),
  INDEX auth_page_group_pageId_idx  (pageId),
  INDEX auth_page_group_groupId_idx (groupId)
);

ALTER TABLE auth_page_group
  ADD CONSTRAINT auth_page_group_pageId_fkey
  FOREIGN KEY (pageId) REFERENCES page(id) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE auth_page_group
  ADD CONSTRAINT auth_page_group_groupId_fkey
  FOREIGN KEY (groupId) REFERENCES auth_group(id) ON DELETE CASCADE ON UPDATE CASCADE;
```

### Resulting relation map

```
user ──auth_user_group──> auth_group ──auth_group_role──> auth_role ──> auth_permission
  └──auth_user_role──────────────────────────────────────────┘
                              │
                              └──auth_page_group──> page ──parentId──> page (sub-pages)
```

`page` gains its first real FK into the RBAC graph while keeping its self-reference.

### Convention compliance

`auth_page_group` is structurally identical to the four existing join tables
(`UserGroup` `schema.prisma:182-195`, `GroupRole` `:212-225`, `UserRole` `:228-241`,
`RolePermission` `:256-269`):

| Convention | Applied |
| ---------- | ------- |
| Name `auth_<a>_<b>` via `@@map` | `auth_page_group` |
| Surrogate `id String @id @default(uuid())` | yes |
| `@@unique([a, b])` prevents duplicate links | `@@unique([pageId, groupId])` |
| Index on every FK column | `@@index([pageId])`, `@@index([groupId])` |
| `onDelete: Cascade` on both FKs | yes |
| `createdAt` only, no `updatedAt` | yes — join rows are added/removed, never edited |

No new pattern is introduced.

## Steps

- [ ] 1. Run `mcp__Prisma__migrate-status` to confirm no drift before touching the schema
- [ ] 2. Add the `PageGroup` model to `prisma/schema.prisma`
- [ ] 3. Add `pageGroups PageGroup[]` to the `Page` model
- [ ] 4. Add `pageGroups PageGroup[]` to the `Group` model
- [ ] 5. Run `mcp__Prisma__migrate-dev` with name `add_page_group`
- [ ] 6. Review the generated `migration.sql` against the expected SQL above
- [ ] 7. Verify the live table with `mcp__mysql__read_table_schema` and `mcp__mysql__list_foreign_keys`
- [ ] 8. Confirm all 15 `page` rows are untouched and `auth_page_group` is empty
- [ ] 9. (Optional) Add demo seed rows to `prisma/seed.ts`, idempotent via `upsert`

## Risks

| Risk | Severity | Mitigation |
| ---- | -------- | ---------- |
| Migration fails against MariaDB | Low | Same DDL shape as four existing join tables, already proven in `20260730045347_init` |
| Empty table read as "deny all" by future code | **High** | Semantics are documented here and must be encoded in the gate: `if (allowedGroupIds.length === 0) skip the check` |
| Admin locks themselves out of `/admin/pages` | **High** | Not reachable in this plan (schema only, no gate change). The follow-up gate plan must include an admin bypass or an escape hatch |
| Users assigned via `auth_user_role` bypass group scoping | Medium | `auth_user_role` has 0 rows today, so no live impact. Must be addressed in the gate plan |
| Glob rows need their own group list | Medium | `/admin/courts` and `/admin/courts/*` are separate rows. Document that restricting one does not restrict the other |
| `cust-test@example.com` belongs to no group | Low here | Zero impact while the table is empty. Becomes relevant only when group gating is enforced |
| Schema churn if `requiredUserKind` is dropped later | Low | Deliberately deferred. That drop is a separate migration with its own data prerequisites |

## Verification Strategy

Schema and database only — no app behavior changes in this plan.

```bash
# 1. Pre-flight: no existing drift
mcp__Prisma__migrate-status

# 2. Apply
mcp__Prisma__migrate-dev  name=add_page_group

# 3. Table exists with the right shape
mcp__mysql__read_table_schema  table_name=auth_page_group
#    expect exactly 4 columns: id, pageId, groupId, createdAt

# 4. Both FKs present with CASCADE
mcp__mysql__list_foreign_keys  table_name=auth_page_group
#    expect auth_page_group_pageId_fkey  → page(id)
#           auth_page_group_groupId_fkey → auth_group(id)

# 5. Unique + both indexes present
mcp__mysql__list_indexes  table_name=auth_page_group
#    expect UNIQUE (pageId, groupId), INDEX (pageId), INDEX (groupId)

# 6. Nothing existing was disturbed
mcp__mysql__run_select_query
  SELECT COUNT(*) FROM page;              -- expect 15
  SELECT COUNT(*) FROM auth_page_group;   -- expect 0
  SELECT COUNT(*) FROM page WHERE parentId IS NOT NULL;  -- expect 0, column still present

# 7. Prisma client regenerated and compiles
npm run build
```

Pass criteria: `auth_page_group` exists with 4 columns, 2 cascading FKs, 1 unique
constraint, 2 indexes; `page` still has all 12 columns including `parentId`; all 15
`page` rows intact; build succeeds.

## Out of Scope

Deferred to follow-up plans, in this order:

1. **Gate wiring** — `PageNavDTO.allowedGroupIds`, the `select` in
   `lib/queries/pages.ts:71-86`, the group check in `lib/auth/page-gate.ts`, and the
   matching filter in `getVisiblePagesForUser()` (`page-gate.ts:122-143`). Both call
   sites must share one predicate or they will drift.
2. **Admin UI** — group multi-select in `page-form-dialog.tsx`, transactional
   `deleteMany` + `createMany` in `lib/actions/rbac/page-actions.ts`, `groupIds` in
   `lib/schemas/page-schema.ts`.
3. **`parentId` activation** — the form never sends it; `PageNavDTO` omits it; the
   sidebar renders flat. Needed before sub-pages work.
4. **`requiredUserKind` removal** — blocked on assigning every user to a group and
   converting the 5 kind-only rows to permission gates.
5. **Dead-code cleanup** — `isPatternMatch` (returned, never consumed),
   `getPageByPath()` / `getPageById()` / `getPageNavByPath()` (zero callers), and the
   unreachable `routeType='API'` branch.

## Deviations

(empty until implementation begins)
