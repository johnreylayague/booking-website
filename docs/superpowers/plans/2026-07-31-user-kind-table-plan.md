# Page → auth_group FK (Drop USER_KINDS + Add `kind` Column) — Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking.

## Goal

Move the `USER_KINDS` TS constant and the hardcoded `group-slug → kind` mapping into the database. Add a `kind` column to `auth_group` so each group declares its own kind. `Page.requiredUserKind` (string) becomes `Page.requiredGroupId` (FK to `auth_group.id`). The gate checks group membership; the kind is read from the group row.

## Architecture

The `auth_group` table gains a `kind` column. Each group now declares its kind as data. The `USER_KINDS` TS constant is dropped. `computeUserKind` reads `group.kind` from the user's groups. The `Page` table gains a FK to `auth_group`. The gate is a binary "is the user in this group?" check.

**Why this design:**
- The four kind slugs are derived from the four seed groups. Encoding the kind on the group makes the DB the source of truth.
- No new table. The existing `auth_group` table is the source of truth.
- Two parallel sources of truth (the `kind` column and the `requiredGroupId` FK) are reconciled because the FK references a group whose `kind` is already declared.
- A user being in the `administrators` group is exactly what "is admin" means.
- `kind` is a plain `String?` column — adding a new kind is a row update, no migration. The seed is the source of valid kinds.

## Scope

**In scope:**
- Add `kind: String?` column to `auth_group` (Prisma enum).
- Drop `Page.requiredUserKind` (string) → add `Page.requiredGroupId` (FK to `auth_group.id`).
- Drop the `USER_KINDS` and `KIND_GROUP_SLUGS` TS constants.
- Refactor `computeUserKind` to query `group.kind` from the DB.
- Update the page-access gate to check group membership.
- Update the seed to declare kinds on each seeded group.
- Update the admin UI (Required-group dropdown reads groups from DB).

**Out of scope:**
- New `UserKind` table (the original plan). Replaced with this approach.
- `PERMISSIONS` typed constants (separate task).
- Changes to role/group seeding (groups stay as-is).
- Renaming groups (e.g., `administrators` → `admin`).

## Current State (file:line evidence)

- `lib/auth/user-kind.ts:13-18` — `USER_KINDS` constant with 4 values.
- `lib/auth/user-kind.ts:38-40` — `USER_KIND_RANK` derived from the constant.
- `lib/auth/user-kind.ts:42-50` — `isAtLeast` uses TS rank.
- `lib/auth/user-kind.ts:54-62` — `computeUserKind` checks `PERMISSIONS.ADMIN_ACCESS` / `PERMISSIONS.STAFF_ACCESS`.
- `prisma/schema.prisma:168-180` — `Group` model (table `auth_group`).
- `prisma/schema.prisma:357-394` — `Page.requiredUserKind` is a free `String?`.
- `prisma/seed.ts:69-91` — 4 seed groups: `administrators`, `super-admins`, `staff-team`, `customers`.
- `lib/auth/page-gate.ts:108-117` — kind gate compares string to TS const.
- `lib/actions/auth-actions.ts:74-88` — public signup auto-joins user to `customers` group.

## Approach

### Schema

```prisma
model Group {
  id          String   @id @default(uuid())
  slug        String   @unique
  name        String   @unique
  description String?
  /// Optional kind tag. Drives `computeUserKind` and the UI.
  /// If null, the group is not a user-kind group (e.g. a future "premium-users" group).
  /// The seed is the source of valid kinds; new kinds are added by inserting
  /// a row with a new value (e.g. 'vendor'). No migration required.
  kind        String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  userGroups  UserGroup[]
  groupRoles  GroupRole[]
  pages       Page[]

  @@map("auth_group")
}

model Page {
  // ... existing fields ...
  requiredGroupId String?
  requiredGroup   Group? @relation(fields: [requiredGroupId], references: [id], onDelete: SetNull)

  @@index([requiredGroupId])
  @@map("page")
}
```

`kind` is a plain `String?` column — no Prisma enum. The DB accepts any string. The TS layer validates known kinds via a Zod schema at the server-action boundary. The seed is the source of valid kinds; new kinds are added by inserting a Group row with a new value.

### Refactor `lib/auth/user-kind.ts`

```ts
// before
export const USER_KINDS = { ADMIN: 'admin', ... } as const;
export const USER_KIND_RANK: Record<UserKind, number> = { ... };
export function isAtLeast(userKind, requiredKind) { ... }
export async function computeUserKind(userId) { ... }  // permission-based

// after
import { getUserGroupsWithKind } from '@/lib/queries/groups';

export type UserKind = string;  // any string from the DB column

const KIND_PRIORITY: Record<string, number> = {
  admin: 100,
  staff: 50,
  customer: 10,
  guest: 0,
};

export async function computeUserKind(userId: string | undefined): Promise<string> {
  if (!userId) return 'guest';
  const groups = await getUserGroupsWithKind(userId);
  const kinds = groups.map(g => g.kind).filter((k): k is string => k !== null);
  if (kinds.length === 0) return 'guest';
  return kinds.reduce((highest, k) =>
    (KIND_PRIORITY[k] ?? 0) > (KIND_PRIORITY[highest] ?? 0) ? k : highest
  );
}

export function isAtLeast(userKind: string, required: string): boolean {
  return (KIND_PRIORITY[userKind] ?? 0) >= (KIND_PRIORITY[required] ?? 0);
}

export async function userInGroup(userId: string, groupId: string): Promise<boolean> {
  const row = await prisma.userGroup.findUnique({
    where: { userId_groupId: { userId, groupId } },
  });
  return row !== null;
}

// Backward-compat helpers (read from computeUserKind)
export async function isAdmin(uid: string) { return (await computeUserKind(uid)) === 'admin'; }
export async function isStaff(uid: string) { return (await computeUserKind(uid)) === 'staff'; }
export async function isCustomer(uid: string) { return (await computeUserKind(uid)) === 'customer'; }
export async function isGuest(uid: string) { return (await computeUserKind(uid)) === 'guest'; }
export async function isAdminOrStaff(uid: string) {
  const k = await computeUserKind(uid);
  return k === 'admin' || k === 'staff';
}
```

**Removed:** `USER_KINDS` constant, `USER_KIND_RANK` constant.
**Kept:** `computeUserKind`, `isAdmin`, `isStaff`, etc. (now async).
**`UserKind` type:** downgraded to `string` because the column is a plain string.
**Cost:** a typo in a seed row (e.g. `'admine'`) would slip through. The Zod schema in the page action validates against known kinds.

### Gate change

```ts
// before (lib/auth/page-gate.ts:108-117)
if (match.page.requiredUserKind) {
  const userKind = await computeUserKind(session.user.id);
  const requiredKind = match.page.requiredUserKind as UserKind;
  if (!isAtLeast(userKind, requiredKind)) {
    redirect('/forbidden');
  }
}

// after
if (match.page.requiredGroupId) {
  const isMember = await userInGroup(session.user.id, match.page.requiredGroupId);
  if (!isMember) {
    redirect('/forbidden');
  }
}
```

The page gate now bypasses the kind system entirely. It checks "is the user in this specific group?" — the most direct access check.

### DTO update

```ts
// lib/dto/page.ts
interface PageNavDTO {
  // ... existing fields ...
  requiredGroupId: string | null;   // replaces requiredUserKind
  // ...
}
```

### Seed updates

```ts
// prisma/seed.ts — inside the existing transaction

// Update group seeds to declare kinds
const adminGroup = await tx.group.upsert({
  where: { slug: 'administrators' },
  update: { kind: 'admin' },
  create: { slug: 'administrators', name: 'Administrators', description: 'Admin users', kind: 'admin' },
});
const superAdminGroup = await tx.group.upsert({
  where: { slug: 'super-admins' },
  update: { kind: 'admin' },
  create: { slug: 'super-admins', name: 'Super Admins', description: 'Super admin users', kind: 'admin' },
});
const staffGroup = await tx.group.upsert({
  where: { slug: 'staff-team' },
  update: { kind: 'staff' },
  create: { slug: 'staff-team', name: 'Staff Team', description: 'Staff users', kind: 'staff' },
});
const customerGroup = await tx.group.upsert({
  where: { slug: 'customers' },
  update: { kind: 'customer' },
  create: { slug: 'customers', name: 'Customers', description: 'Customer users', kind: 'customer' },
});

// Map page seeds to requiredGroupId
const groupBySlug = new Map<string, string>([
  ['administrators', adminGroup.id],
  ['staff-team', staffGroup.id],
  ['customers', customerGroup.id],
]);

const pageSeeds = [
  { pathPattern: '/admin',              requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/courts',       requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/courts/*',     requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/availability', requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/bookings',     requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/rbac',         requiredGroupSlug: 'administrators' },
  { pathPattern: '/admin/pages',        requiredGroupSlug: 'administrators' },
  { pathPattern: '/staff',              requiredGroupSlug: 'staff-team' },
  { pathPattern: '/customer',           requiredGroupSlug: 'customers' },
  { pathPattern: '/customer/bookings',  requiredGroupSlug: 'customers' },
  { pathPattern: '/customer/checkout',  requiredGroupSlug: 'customers' },
  { pathPattern: '/customer/profile',   requiredGroupSlug: 'customers' },
];

for (const page of pageSeeds) {
  await tx.page.upsert({
    where: { pathPattern: page.pathPattern },
    update: {
      // ... other fields ...
      requiredGroupId: groupBySlug.get(page.requiredGroupSlug) ?? null,
    },
    create: {
      // ... other fields ...
      requiredGroupId: groupBySlug.get(page.requiredGroupSlug) ?? null,
    },
  });
}
```

## Affected Files

| File | Action | Reason |
|------|--------|--------|
| `prisma/schema.prisma` | Modify | Add `UserKind` enum, `Group.kind` column, `Page.requiredGroupId` FK |
| `prisma/migrations/<timestamp>_add_group_kind_page_required_group_id/migration.sql` | Create | Migration |
| `prisma/seed.ts` | Modify | Declare kinds on each seed group; update page seed to use FK |
| `lib/dto/page.ts` | Modify | `requiredGroupId` replaces `requiredUserKind` in DTOs |
| `lib/queries/groups.ts` | Create | `getUserGroups`, `getUserGroupsWithKind`, `getGroupBySlug` (cached) |
| `lib/auth/user-kind.ts` | Modify | Drop `USER_KINDS`, `USER_KIND_RANK`; gate reads `group.kind` |
| `lib/auth/page-gate.ts` | Modify | Replace kind check with `userInGroup` |
| `lib/auth/page-access.ts` | Modify | DTO type alignment |
| `lib/queries/pages.ts` | Modify | Drop `requiredUserKind` from select |
| `components/admin/admin-sidebar.tsx` | Modify (maybe) | If it uses kind strings |
| `app/(protected)/admin/pages/_components/page-form-dialog.tsx` | Modify | Drop hardcoded kind dropdown; fetch groups from DB |
| `app/(protected)/admin/pages/_components/pages-tab.tsx` | Modify | Show group name |
| `lib/actions/rbac/page-actions.ts` | Modify | Validate `requiredGroupId` exists before write |
| `lib/schemas/page-schema.ts` | Modify | Replace `requiredUserKind` field with `requiredGroupId` |

## Steps

### Phase 1 — Schema and migration

- [ ] **1. Modify `prisma/schema.prisma`**:
  - Add `kind: String?` column to `Group` (plain string, no enum).
  - Drop `Page.requiredUserKind` (string).
  - Add `Page.requiredGroupId` (FK to `auth_group.id`).
  - Add `pages` back-relation on `Group`.
- [ ] **2. Generate migration — MANUAL.** Stop and ask the user to run:
  ```bash
  npx prisma migrate dev --name add_group_kind_and_page_required_group
  ```
  Wait for confirmation.
- [ ] **3. Verify** the migration applied. Run `mcp__mysql__read_table_schema` for `auth_group` and `page`, confirm `kind` and `requiredGroupId` columns exist.

### Phase 2 — Query and DTO

- [ ] **4. Create `lib/queries/groups.ts`** with `getUserGroups(userId)`, `getUserGroupsWithKind(userId)`, `getGroupBySlug(slug)`. Use `react/cache()`.
- [ ] **5. Update `lib/dto/page.ts`** — replace `requiredUserKind` with `requiredGroupId` in `PageNavDTO` and `PageDTO`.

### Phase 3 — Auth refactor

- [ ] **6. Refactor `lib/auth/user-kind.ts`**:
  - Drop `USER_KINDS`, `USER_KIND_RANK`.
  - Replace `isAtLeast` with sync helper over local `KIND_PRIORITY` map.
  - `computeUserKind` reads `getUserGroupsWithKind`.
  - Add `userInGroup(userId, groupId)`.
  - Make `isAdmin`, `isStaff`, etc. async (read from `computeUserKind`).
- [ ] **7. Update `lib/auth/page-gate.ts`**:
  - Replace kind gate with `userInGroup` check.
  - `getVisiblePagesForUser` filters by group membership.
- [ ] **8. Update `lib/queries/pages.ts`** to drop `requiredUserKind` from select.
- [ ] **9. Update `lib/auth/page-access.ts`** if it uses `requiredUserKind` directly.

### Phase 4 — Admin UI

- [ ] **10. Update `app/(protected)/admin/pages/_components/page-form-dialog.tsx`**:
  - Drop hardcoded `admin/staff/customer/guest` dropdown.
  - Fetch groups from `getGroupsLookup()`, render as dropdown.
- [ ] **11. Update `app/(protected)/admin/pages/_components/pages-tab.tsx`**: show group name (or slug) instead of kind.
- [ ] **12. Update `lib/actions/rbac/page-actions.ts`**:
  - Validate `requiredGroupId` exists before write.
- [ ] **13. Update `lib/schemas/page-schema.ts`** — replace `requiredUserKind` field with `requiredGroupId`.

### Phase 5 — Seed

- [ ] **14. Update `prisma/seed.ts`**:
  - Update group upserts to declare `kind` on each.
  - Update page seed block to set `requiredGroupId` via FK lookup.
- [ ] **15. Run seed.** Agent runs `npx prisma db seed` and confirms 15 Page rows with `requiredGroupId` set + 4 groups with `kind` set.

### Phase 6 — Verification

- [ ] **16. Type check** — `npx tsc --noEmit` clean for new files.
- [ ] **17. Smoke test** — restart dev server, confirm:
  - `/admin` (admin) → 200.
  - `/admin` (customer) → 307 → /forbidden.
  - `/customer/profile` (customer) → 200.
  - `/admin/pages` (admin) → 200; dropdown shows the 4 group names.
- [ ] **18. Row check** — `mcp__mysql__run_select_query("SELECT pathPattern, requiredGroupId FROM page ORDER BY sortOrder")` confirms 15 rows with FK set; `SELECT slug, kind FROM auth_group` confirms 4 groups with kind set.

## Risks

- **Risk:** A user with `admin` role directly (via `UserRole`, not in any group) is no longer admin by the page gate.
  - **Mitigation:** Today's seeded users are all in groups. Direct `UserRole` assignments are exceptional. If exploited, the user is "less admin" — fail-closed. Document.
- **Risk:** Public signup auto-joins users to `customers` group. After this change, the gate works for the customer kind. If a user signs up via the API directly (bypassing the action), they have no group and would be denied customer pages.
  - **Mitigation:** Same behavior as today. Document.
- **Risk:** Two `admin` groups (`administrators` and `super-admins`) both have `kind: 'admin'`. The page gate uses `requiredGroupId` (a specific group), so a page gated on `administrators` is NOT accessible to `super-admins` members.
  - **Mitigation:** Seed uses `administrators` for all admin pages. If `super-admins` should also access `/admin/*`, they need to be in `administrators` too. Acceptable for the seeded users (the parent layout already gates with `admin.access`).
- **Risk:** Dropping `USER_KINDS` and `USER_KIND_RANK` breaks any consumer that imports them.
  - **Mitigation:** Grep for `USER_KINDS` and `USER_KIND_RANK` first; update each call site.
- **Risk:** The `isAtLeast` helper is kept as a sync function over a local `KIND_PRIORITY` map. The map is a small TS const, but unknown kinds default to priority 0. New kinds work but lack hierarchical ordering.
  - **Mitigation:** Document. To give a new kind a higher priority, add it to `KIND_PRIORITY` in `lib/auth/user-kind.ts`. The map is informational — groups can declare any kind.
- **Risk:** A typo in a seed row (e.g. `'admine'`) would slip through and silently give a user "kind: admine" with priority 0.
  - **Mitigation:** The page-form-dialog Zod schema validates the dropdown options against the seed values. The page gate uses `userInGroup` (binary), not kind, so even a typo'd kind doesn't open access.

## Verification Strategy

1. **Migration:** `mcp__mysql__read_table_schema` for `auth_group` shows `kind` column (varchar); `page` shows `requiredGroupId` FK.
2. **Type check:** `npx tsc --noEmit` clean for new files.
3. **Seed:** `mcp__mysql__run_select_query("SELECT slug, kind FROM auth_group")` returns 4 rows with kind set.
4. **Smoke test:** restart dev server, replay the matrix from the universal page-access plan.
5. **Round-trip:** add a new Page row via `/admin/pages` UI with `requiredGroupId = <customers.id>`; verify the FK is set.

## Deviations

(empty until implementation begins)
