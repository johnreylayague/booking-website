# RBAC — Role-Based Access Control (Explained)

**Audience:** developers learning this codebase from scratch.
**Read this once top-to-bottom. After that, use the headings to jump back.**

This file explains **everything** related to Role-Based Access Control in this
repository: what it is, where it lives in the database, what values get
seeded, how a user receives a role, how an HTTP request is authorized, the
server-side and client-side helpers, and the gotchas that catch people
off-guard.

> Every claim in this doc cites `file:line`. If you find a contradiction
> between this file and the code, the code is correct — open the file and
> verify.

---

## 1. What RBAC Solves Here

CourtAccess lets three kinds of people use the same site:

- **Customers** — browse courts, book a slot, manage their own profile.
- **Staff** — view customers, view/update bookings, manage their own profile.
- **Admins / Super Admins** — everything staff can do, plus manage users,
  settings, and reports.

A naïve approach puts a `role` column on the `user` table and a giant
`if (role === 'admin')` ladder in every server action. That breaks the moment
you need "admin can edit bookings but not delete users" — the role name is
too coarse.

This repo's RBAC replaces the single role with a chain of four join tables
so an authorization check answers one question: **does this user have
permission `bookings.update`?** The chain is:

```
user ──► user_group ──► group ──► group_role ──► role ──► role_permission ──► permission
  │
  └────► user_role ──────────────────────────────────────────► role ──► ...
```

Two arrows leaving `user`: most users get roles through a **group**
(joinable, easy to manage); exceptional users can also get a role
**directly** (bypass-the-group).

---

## 2. The Big Picture (ASCII)

```
                       ┌───────────────────────────┐
                       │           user            │
                       │  id, email, name (uniq)   │
                       └─────┬─────────────┬───────┘
                             │             │
                  userGroup  │             │  userRole
                             ▼             ▼
       ┌──────────────────────────┐   ┌──────────────────────────────┐
       │       auth_group         │   │       auth_user_role         │
       │  slug, name, description │   │  uniq(userId, roleId)        │
       └──────────┬───────────────┘   └────────────────┬─────────────┘
                  │                                    │
                  │  groupRole                         │
                  ▼                                    │
        ┌──────────────────┐                           │
        │  auth_group_role │                           │
        │ uniq(group,role) │                           │
        └────────┬─────────┘                           │
                 │                                     │
                 │   shared with ─────────────────────┘
                 ▼
            ┌─────────────────────────────┐
            │          auth_role          │
            │  slug, name (uniq)          │
            └──────────────┬──────────────┘
                           │
                           │  rolePermission
                           ▼
                ┌──────────────────────────┐
                │     auth_role_permission  │
                │  uniq(roleId, permission) │
                └──────────────┬───────────┘
                               ▼
                  ┌───────────────────────────┐
                  │      auth_permission       │
                  │  resource, action, key     │
                  │  e.g. "users.view"         │
                  └───────────────────────────┘
```

(Schema reference: `docs/prisma/schema-tables-diagram.md` —
`prisma/schema.prisma:145-269`. `Session` starts at `:271`.)

---

## 3. Database Tables, One by One

### 3.1 `user` (the identity)

- **Purpose:** the account authenticated by Better Auth.
- **Why it exists separately from `profile`:** Better Auth owns `user`; the
  app's `profile` is app-specific data (full name, phone, status).
- **Prisma location:** `prisma/schema.prisma:145-166`.

Key fields:

| field | type | note |
|---|---|---|
| `id` | `String` (PK, set by Better Auth) | used as FK in every join table |
| `email` | unique | login identity |
| `emailVerified` | `Boolean @default(false)` | Better Auth flow |
| `userGroups` | `UserGroup[]` | RBAC path 1 |
| `userRoles` | `UserRole[]` | RBAC path 2 (exceptional) |

### 3.2 `auth_group` (a team bucket)

- **Purpose:** groups many users who share the same responsibilities.
- **Why it exists:** you want "everyone in the customer group" to behave
  the same way. Adding a new customer = add a row to `auth_user_group`,
  not to `auth_role_permission`.
- **Prisma location:** `prisma/schema.prisma:168-180`.

Seeded values (`prisma/seed.ts:69-91`):

| slug | name | description |
|---|---|---|
| `administrators` | Administrators | Admin users |
| `super-admins` | Super Admins | Super admin users |
| `staff-team` | Staff Team | Staff users |
| `customers` | Customers | Customer users |

### 3.3 `auth_role` (a responsibility)

- **Purpose:** names an access level. Roles carry permissions; users carry
  roles (directly or via group).
- **Why it's not on `user`:** a user can belong to multiple roles via
  multiple groups, and a role can be reused across many groups. Keeping
  `role` separate lets one role ("customer") be attached to many groups,
  and one group ("customers") hold many roles.
- **Prisma location:** `prisma/schema.prisma:197-210`.

Seeded values (`prisma/seed.ts:44-66`):

| slug | name |
|---|---|
| `admin` | Administrator |
| `super-admin` | Super Admin |
| `staff` | Staff |
| `customer` | Customer |

### 3.4 `auth_permission` (one allowed action)

- **Purpose:** a single capability, named `resource.action`.
- **Why keys exist:** the table also stores `resource` + `action` so you
  can query by either, but `key` is the canonical string used at runtime.
- **Prisma location:** `prisma/schema.prisma:243-254`.

Seeded values (`lib/auth/permissions-seed.ts:5-32`):

| resource | action | key |
|---|---|---|
| users | view / create / update / delete | `users.view` / `users.create` / `users.update` / `users.delete` |
| users | * | `users.*` (wildcard) |
| bookings | view / create / update / delete | `bookings.view` / `bookings.create` / `bookings.update` / `bookings.delete` |
| bookings | * | `bookings.*` |
| reports | view | `reports.view` |
| settings | view / update | `settings.view` / `settings.update` |
| settings | * | `settings.*` |
| customers | view | `customers.view` |
| profile | view / update | `profile.view` / `profile.update` |
| admin | access | `admin.access` (route gate) |
| staff | access | `staff.access` (route gate) |

The two `*.access` permissions are **synthetic** — they don't represent a
real CRUD operation; they're used by `requireAdmin` / `requireStaff` to
guard a route group.

### 3.5 The four join tables

| Table | Holds | Why | Prisma line |
|---|---|---|---|
| `auth_user_group` | `userId + groupId` | puts a user into a group | `prisma/schema.prisma:182-195` |
| `auth_group_role` | `groupId + roleId` | gives a role to everyone in the group | `prisma/schema.prisma:212-225` |
| `auth_user_role` | `userId + roleId` | direct role assignment, exceptional cases | `prisma/schema.prisma:228-241` |
| `auth_role_permission` | `roleId + permissionId` | attaches permissions to a role | `prisma/schema.prisma:256-269` |

Every join table has a composite unique constraint
(`@@unique([userId, groupId])` etc.) so the same pair can never be inserted
twice — which makes `upsert` idempotent and safe to retry.

---

## 4. Seeded Mappings

### 4.1 Group → Role (`prisma/seed.ts:93-105`)

| group | role |
|---|---|
| administrators | admin |
| super-admins | super-admin |
| staff-team | staff |
| customers | customer |

### 4.2 Role → Permissions (`lib/auth/permissions-seed.ts:98-122`)

**admin**

- `users.*`
- `bookings.*`
- `settings.*`
- `reports.view`
- `customers.view`
- `profile.view`, `profile.update`
- `admin.access`

**super-admin** — all admin permissions plus:

- `staff.access`

**staff**

- `customers.view`
- `bookings.view`, `bookings.update`
- `profile.view`, `profile.update`
- `staff.access`

**customer**

- `profile.view`, `profile.update`
- `bookings.create`, `bookings.view`

### 4.3 Seeded demo users (`prisma/seed.ts:127-205`)

| user | group | source of credentials |
|---|---|---|
| Admin | administrators | `ADMIN_EMAIL` + `ADMIN_PASSWORD` env vars |
| Staff | staff-team | `STAFF_EMAIL` + `STAFF_PASSWORD` env vars |
| Test customer (`test@example.com`, `id=user-1`) | customers | hardcoded |

Each demo user is created with a Better Auth `Account` row carrying the
hashed password. Without those env vars, the admin/staff users are skipped
on first run — add them to `.env` and re-run `prisma db seed`.

---

## 5. How a User Gets Permissions

### 5.1 The default path — signup (`lib/actions/auth-actions.ts:20-116`)

When someone signs up via Better Auth:

1. Better Auth creates a `user` row.
2. The signup action calls `createProfile(...)` to create the app-side
   `profile` row.
3. The action upserts a row into `auth_user_group` linking the new user
   to the `customers` group (`lib/actions/auth-actions.ts:69-88`):

```ts
// Assign to Customers group idempotently (upsert — safe to retry)
const customersGroup = await prisma.group.findUnique({
  where: { slug: 'customers' },
});

if (customersGroup) {
  await prisma.userGroup.upsert({
    where: {
      userId_groupId: {
        userId: user.id,
        groupId: customersGroup.id,
      },
    },
    update: {},
    create: {
      userId: user.id,
      groupId: customersGroup.id,
    },
  });
}
```

The `if (customersGroup)` guard exists so signup doesn't crash if the
seed (which creates the `customers` group) hasn't run yet. The user never
directly receives the `customer` role — they receive the **group**, and
the group's `GroupRole` mapping gives them the role. To give a new
signup the `customer` role differently, change this block.

### 5.2 The exceptional path — `UserRole`

If you need "user X has the admin role without being in the
`administrators` group" (e.g., a temporary promotion), insert directly
into `auth_user_role`. The runtime treats both paths equally — see
`lib/auth/permissions.ts:54-73` where `getUserPermissions` collects
permissions from **both** `userGroups → groupRoles → role → permissions`
and `userRoles → role → permissions`.

### 5.3 How permissions are computed (`lib/auth/permissions.ts:11-73`)

The `getUserPermissions` function walks both paths and merges them into a
deduplicated `Set`:

```ts
const permSet = new Set<PermissionString>();

// From groups
for (const ug of user.userGroups) {
  for (const gr of ug.group.groupRoles) {
    for (const rp of gr.role.permissions) {
      permSet.add(rp.permission.key as PermissionString);
    }
  }
}

// From direct role assignments
for (const ur of user.userRoles) {
  for (const rp of ur.role.permissions) {
    permSet.add(rp.permission.key as PermissionString);
  }
}

return [...permSet];
```

Wrapped in React `cache(...)` so multiple calls in the same request hit
the DB only once.

---

## 6. Request-Time Authorization

### 6.1 Hop tree

```
[Browser] hits /admin/anything
  │
  └─[proxy.ts] (proxy.ts:18-26) ───── checks session cookie only
       │   if missing → redirect /auth/admin/login
       │
       └─[Next.js App Router] routes to (protected)/admin/layout.tsx
            │
            └─[requireAdmin()] (lib/auth/actions.ts:35-37)
                 │
                 └─[requirePermission('admin.access')] (lib/auth/actions.ts:22-29)
                      │
                      ├─[requireAuth()] (lib/auth/actions.ts:10-16)
                      │   └─→ if no session → redirect /auth/login
                      │
                      └─[can(userId, perm)] (lib/auth/permissions.ts:80-83)
                           │
                           └─[getUserPermissions(userId)] (lib/auth/permissions.ts:11-73)
                                │
                                └─[prisma.user.findUnique] with deep include
                                     │
                                     └─→ if !hasPermission → redirect /forbidden
                                      (lib/auth/permissions.ts:89-100 supports wildcard)
```

### 6.2 Edge proxy (`proxy.ts`)

The proxy is the first guard:

- `/admin/**` — must have a session cookie; if not, redirect to
  `/auth/admin/login?callbackUrl=...` (`proxy.ts:18-26`).
- `/staff/**` — same, redirect to `/auth/staff/login` (`proxy.ts:28-36`).
- `/customer/**` — must have a session; redirect to `/auth/login`
  (`proxy.ts:38-46`).

The proxy **does not check roles**. Comments in the file are explicit
about this — the actual role verification happens in the layout in the
Node runtime, where Prisma is available.

### 6.3 Server layout (`app/(protected)/admin/layout.tsx:9-10`)

```ts
// Middleware checks session cookie, requireAdmin checks permissions
await requireAdmin();
```

That's the entire authorization surface for `/admin`. Same pattern for
`/staff` (`app/(protected)/staff/layout.tsx:8-10`) and `/customer`
(which only needs `requireAuth` — `app/(protected)/customer/layout.tsx:11-14`).

### 6.4 Permission check helpers (`lib/auth/actions.ts:22-45`)

```ts
export async function requirePermission(perm: PermissionString) {
  const session = await requireAuth();
  const allowed = await can(session.user.id, perm);
  if (!allowed) {
    redirect('/forbidden');
  }
  return session;
}

export async function requireAdmin() {
  return requirePermission(PERMISSIONS.ADMIN_ACCESS);
}

export async function requireStaff() {
  return requirePermission(PERMISSIONS.STAFF_ACCESS);
}
```

Use `requirePermission(PERMISSIONS.BOOKINGS_UPDATE)` in any server action
that mutates a booking. The user gets bounced to `/forbidden` if they
lack the permission.

### 6.5 Wildcard resolution (`lib/auth/permissions.ts:89-100`)

```ts
export function hasPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  if (userPerms.includes(needed)) return true;
  const [resource] = needed.split('.') as [string, string];
  if (userPerms.includes(`${resource}.*` as PermissionString)) return true;
  return false;
}
```

If a role holds `users.*`, then `users.view`, `users.delete`, etc. all pass
without listing each one. The admin role uses this — only seven rows in
`auth_role_permission`, but it covers every `users.*` operation.

---

## 7. Server-Side Helpers — Reference

| Helper | Location | Use |
|---|---|---|
| `requireAuth()` | `lib/auth/actions.ts:10-16` | Ensure a session; redirects to `/auth/login` if not. Returns the session. |
| `requirePermission(perm)` | `lib/auth/actions.ts:22-29` | Ensure a session **and** the permission; redirects to `/forbidden`. |
| `requireAdmin()` | `lib/auth/actions.ts:35-37` | Convenience: `requirePermission(ADMIN_ACCESS)`. |
| `requireStaff()` | `lib/auth/actions.ts:43-45` | Convenience: `requirePermission(STAFF_ACCESS)`. |
| `can(userId, perm)` | `lib/auth/permissions.ts:80-83` | Boolean check; use inside server actions when you don't want to redirect. |
| `hasPermission(perms, needed)` | `lib/auth/permissions.ts:89-100` | Sync check against an already-fetched list; supports `resource.*`. |
| `hasAnyPermission(perms, [...])` | `lib/auth/permissions.ts:109-114` | OR check. |
| `hasAllPermissions(perms, [...])` | `lib/auth/permissions.ts:123-128` | AND check. |
| `getUserPermissions(userId)` | `lib/auth/permissions.ts:11-73` | Cached permission list; merges group + direct paths. |
| `getCurrentSession()` | `lib/auth/session.ts:15-17` | Returns Better Auth session from headers (used by `lib/auth/actions.ts`). |
| `getCurrentSession()` | `data/auth.ts:10-12` | Cached equivalent used by DTOs in `data/*` (e.g., `data/booking-dto.ts`, `data/availability-dto.ts`). Two parallel implementations exist. |
| `PERMISSIONS` | `lib/auth/permissions-seed.ts:64-90` | Typed constants like `PERMISSIONS.BOOKINGS_UPDATE`. |

---

## 8. Client-Side Hints

The client only **hides** UI — every server-side check is still required.
A user that tampers with React state cannot bypass `requirePermission`.

### 8.1 Wiring the context (`app/layout.tsx:36-53`)

The root layout is a server component that fetches permissions once and
hands them down via `PermissionsProvider`:

```ts
const session = await getCurrentSession();

let permissions: PermissionString[] = [];
if (session?.user?.id) {
  permissions = await getUserPermissions(session.user.id);
}

// ...
<PermissionsProvider permissions={permissions}>
  {children}
</PermissionsProvider>
```

This is why even the navbar can decide whether to show "Admin" links
without a round-trip.

### 8.2 The context (`lib/auth/context.tsx:1-51`)

Exports:

- `<PermissionsProvider permissions={[...]}>` — server-set, client-consumed.
- `usePermissions()` — returns `{ permissions, hasPermission }`.

The `hasPermission` function inside the context **duplicates** the
server-side one (`lib/auth/permissions.ts:89-100`) for the same wildcard
behavior. If you change one, change both.

### 8.3 The `<Can>` component (`components/auth/can.tsx:1-29`)

```tsx
<Can permission={PERMISSIONS.USERS_DELETE} fallback={<DisabledButton />}>
  <DeleteButton />
</Can>
```

When the user lacks the permission, `fallback` is shown (default `null`).
Use this for buttons/menus/links, **never** for security boundaries.

---

## 9. Worked Examples

### 9.1 Admin opens `/admin/courts`

```
browser → GET /admin/courts
  → proxy.ts:20  (cookie present? yes)
  → app/(protected)/admin/layout.tsx:10  → requireAdmin()
       → requirePermission('admin.access')  (lib/auth/actions.ts:22)
            → requireAuth()  → session OK
            → can(userId, 'admin.access')
                 → getUserPermissions(userId)
                      → prisma finds userGroups → administrators → admin → admin.access ✔
                 → returns true
       → no redirect
  → admin/courts/page.tsx renders
```

### 9.2 Customer books a court

```
browser → POST (server action) bookCourt
  → actions/booking-actions.ts:15-28  bookCourt(data)
       → data/booking-dto.ts:42-81  createBooking(data)
            → getCurrentSession()    (data/auth.ts:10-12, cached)
            → if (!session?.user?.id) throw 'Unauthorized'   (data/booking-dto.ts:52-55)
            → prisma.booking.create(...)
            → return { referenceNumber }
       → revalidatePath('/bookings')   (actions/booking-actions.ts:26)
```

Two important things here:

1. `createBooking` does its **own** session check
   (`data/booking-dto.ts:52-55`) — it does not call `requireAuth()` from
   `lib/auth/actions.ts`. The customer role grants `bookings.create`, so
   no `requirePermission` is wired in. If you add a destructive booking
   action (cancel/delete), wrap it in
   `requirePermission(PERMISSIONS.BOOKINGS_DELETE)` because the customer
   role does **not** hold `bookings.delete`.

2. The `revalidatePath` target is `/bookings`, not `/customer/bookings`
   — the customer booking surface lives under `/bookings` (the customer
   app surface, distinct from the `(protected)/admin/...` route group).

### 9.3 Unauthenticated user hits `/staff`

```
browser → GET /staff
  → proxy.ts:30  (cookie missing)
       → 302 → /auth/staff/login?callbackUrl=/staff
```

If they manually bypass the proxy (e.g., a server action), the
`requireStaff()` call in `app/(protected)/staff/layout.tsx:8-9` is the
second line of defense: it asks for `staff.access`, the user has none,
and they go to `/forbidden`.

---

## 10. Gotchas and Conventions

1. **The proxy is not the security boundary.** Role checks live in the
   Node-runtime layouts (`app/(protected)/<area>/layout.tsx`) where
   Prisma works. The proxy only checks cookies.

2. **Wildcards are one level deep.** `users.*` covers `users.view`, but
   `*` alone or `users.view.*` does nothing. Keep wildcards at the
   `resource.*` shape.

3. **`UserRole` is for exceptions.** Almost every user should reach
   their role through a group. Direct role rows are rare and intentional.

4. **Two enforcement layers, one source of truth.** The server-side
   `hasPermission` (`lib/auth/permissions.ts:89-100`) and the client-side
   `hasPermission` in `lib/auth/context.tsx:26-31` use the same logic. If
   you add a new rule (e.g., tag-based permissions), update both.

5. **Profile status is separate.** `profile.profileStatus`
   (`ProfileStatus.ACTIVE | SUSPENDED`) is not part of RBAC. A customer
   can be SUSPENDED yet still hold `bookings.create`. Add an explicit
   check in the action if you need to block suspended users.

6. **`data/availability-dto.ts` has its own `requireAdmin`.**
   `data/availability-dto.ts:7-12` defines a local helper that throws on
   no session. This pre-dates the centralized `requireAdmin` helper and
   only checks authentication, not permission. If you change RBAC here,
   swap the local helper for `requireAdmin()` from `lib/auth/actions.ts`.
   The local helper pulls `getCurrentSession` from `data/auth.ts`, not
   `lib/auth/session.ts` — both wrap the same Better Auth call but are
   imported separately.

7. **Seeded demo users depend on env vars.** Without `ADMIN_EMAIL` /
   `ADMIN_PASSWORD` / `STAFF_EMAIL` / `STAFF_PASSWORD` in `.env`, only
   the hardcoded `test@example.com` customer is created.

8. **Wildcards must be seeded explicitly.** `admin.access` and
   `staff.access` are not derived from the role name — they're listed
   in `ROLE_PERMISSION_KEYS` (`lib/auth/permissions-seed.ts:98-122`).
   Adding a new route group means adding both the permission and the
   role-permission mapping.

9. **`Cache` is per-request.** `getUserPermissions` uses React
   `cache(...)` (`lib/auth/permissions.ts:11`). Two pages in one request
   share the same array, but two requests always re-query.

10. **Naming convention for permissions is `resource.action`.** Future
    permissions should follow this — `bookings.refund`, `users.invite`.
    Avoid plurals vs. singulars mixing (the project uses `bookings`,
    not `booking`).

---

## 11. File Map

| File | Why it matters |
|---|---|
| `prisma/schema.prisma:145-269` | Defines every RBAC model and join table. |
| `prisma/seed.ts:24-207` | Seeds permissions, roles, groups, group-role links, role-permission links, and demo users. |
| `lib/auth.ts` | Better Auth instance. Does not own RBAC. |
| `lib/auth/permissions-seed.ts` | Source of truth for permission strings + role-permission mappings. Adding a new permission = edit here **and** re-run `prisma db seed`. |
| `lib/auth/permissions.ts` | `getUserPermissions`, `can`, `hasPermission` (with wildcard). |
| `lib/auth/actions.ts` | `requireAuth`, `requirePermission`, `requireAdmin`, `requireStaff`. Use these everywhere. |
| `lib/auth/context.tsx` | Client-side provider + `usePermissions()`. |
| `lib/auth/session.ts` | `getCurrentSession()`, `getCurrentUser()` (used by `lib/auth/actions.ts`). |
| `data/auth.ts` | Parallel cached `getCurrentSession` (used by `data/*` DTOs). |
| `components/auth/can.tsx` | `<Can permission={...}>` for conditional UI rendering. |
| `app/layout.tsx` | Wires `PermissionsProvider` once at the root. |
| `app/(protected)/admin/layout.tsx` | Calls `requireAdmin()` — entry point for `/admin/**` (call at line 10). |
| `app/(protected)/staff/layout.tsx` | Calls `requireStaff()` (call at line 9). |
| `app/(protected)/customer/layout.tsx` | Calls `requireAuth()`. |
| `proxy.ts` | Edge proxy — cookie presence only. |
| `lib/actions/auth-actions.ts` | Signup auto-assigns the new user to the `customers` group. |
| `actions/booking-actions.ts` | Customer-facing `bookCourt` server action — delegates to `data/booking-dto.ts:createBooking` and revalidates `/bookings`. |
| `data/booking-dto.ts` | `createBooking` does its own session check (no `requireAuth`) and grants via the role's `bookings.create`. |
| `data/availability-dto.ts` | Has a local `requireAdmin()` that only checks the session — see gotcha #6. |

---

## 12. Quick-Reference Patterns

These follow the `docs/notes/*.md` numbered-code-block convention. Drop
them into new code without changing the surrounding shape.

```ts
// 1. Guard a server action with a permission
'use server';
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

export async function updateBooking(uuid: string, formData: FormData) {
  const session = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  // ... business logic
}
```

```ts
// 2. Guard a server action with admin access (route gate)
import { requireAdmin } from '@/lib/auth/actions';

export async function listAllUsers() {
  await requireAdmin();
  return prisma.user.findMany();
}
```

```tsx
// 3. Hide UI in a client component
'use client';
import { Can } from '@/components/auth/can';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

<Can permission={PERMISSIONS.USERS_DELETE} fallback={null}>
  <DeleteUserButton />
</Can>
```

```ts
// 4. Boolean check without redirect (e.g., conditional rendering server-side)
import { can } from '@/lib/auth/permissions';

if (await can(session.user.id, PERMISSIONS.SETTINGS_VIEW)) {
  // show settings link
}
```

```ts
// 5. Add a new permission
// Step 1: lib/auth/permissions-seed.ts  → add to PERMISSION_DEFINITIONS
{ resource: 'reports', action: 'export', key: 'reports.export' },

// Step 2: lib/auth/permissions-seed.ts  → add typed constant
REPORTS_EXPORT: 'reports.export' as PermissionString,
// (Alternative for one-off strings: permission('reports', 'export') at
//  lib/auth/permissions-seed.ts:49-54 — useful when you don't want a
//  top-level constant.)

// Step 3: lib/auth/permissions-seed.ts  → add to ROLE_PERMISSION_KEYS.admin (and any other role)
admin: [..., 'reports.export'],

// Step 4: re-run `prisma db seed` so the rows hit the DB.

// Step 5: enforce server-side with requirePermission(PERMISSIONS.REPORTS_EXPORT).
```

```ts
// 6. Promote a single user to admin temporarily (rare)
await prisma.userRole.create({
  data: { userId, roleId: adminRole.id },
});
// They now have admin permissions without joining administrators.
```