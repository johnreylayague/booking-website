# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission, with optional direct UserRole assignments.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, permission)` with request-scoped caching. Middleware performs lightweight session checks only (no DB calls). Login pages unchanged.

**Key design decisions (v5 — final):**
1. **Middleware stays lightweight** — session check only, no DB queries.
2. **Permissions deduplicated and request-cached** — `cache()` from React avoids N+1 queries per request.
3. **Session DTO is lightweight** — does NOT load permissions.
4. **Signup uses Better Auth** — `auth.api.signUpEmail()` then assign group idempotently (upsert). Do NOT bypass Better Auth.
5. **403 page** — authenticated but unauthorized users get a proper error page.
6. **Wildcard permissions seeded** — `users.*`, `bookings.*` etc. exist in DB.
7. **`UserRole` model** — direct user→role assignment alongside group-based assignment.
8. **`requireAdmin()`/`requireStaff()` wrappers** — reduce forgotten permission checks.
9. **Server-side permissions via Context** — permissions fetched in server layout, passed to client via Context.
10. **Typed permission helpers + constants** — `permission()` helper and `PERMISSIONS` constants object.
11. **Explicit permissions** — `admin.access` and `staff.access` stored as actual permissions in DB.
12. **RBAC seed wrapped in transaction** — all-or-nothing seeding.
13. **Indexes on all join tables** — for query performance.
14. **Timestamps on all RBAC tables** — `createdAt`/`updatedAt`.
15. **Role/Group slugs** — stable identifiers, not display names.
16. **Centralized session** — `getCurrentSession()` wrapper.
17. **Permission `key` field** — stored computed string, avoids reconstructing `${resource}.${action}`.
18. **UUID primary keys on join tables** — better future extensibility than composite PKs.
19. **`hasAnyPermission()` / `hasAllPermissions()` helpers** — for batch checks.
20. **`super-admin` role seeded** — future-proof for plugins/system permissions.

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL, React's `cache()`

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, `key` on Permission, UUID PKs on join tables, indexes, timestamps, slugs |
| `lib/auth/permissions-seed.ts` | Create — `PERMISSION_DEFINITIONS` (seed array), `PERMISSIONS` constants, `permission()` helper |
| `lib/auth/session.ts` | Create — `getCurrentSession()` wrapper |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()`, `hasPermission()`, `hasAnyPermission()`, `hasAllPermissions()` |
| `lib/auth/actions.ts` | Create — `requireAuth()`, `requirePermission()`, `requireAdmin()`, `requireStaff()` |
| `lib/auth/context.tsx` | Create — `PermissionsContext` provider for client components |
| `components/auth/can.tsx` | Create — `<Can>` server-aware component |
| `lib/dto/user.ts` | Replace — lightweight `SessionUserDTO` |
| `data/user-dto.ts` | Modify — use `getCurrentSession()` |
| `prisma/seed.ts` | Modify — seed all RBAC tables in transaction with explicit permissions, include `super-admin` role |
| `middleware.ts` | Create — lightweight session check only |
| `lib/auth.ts` | Modify — remove `additionalFields.role` config |
| `app/forbidden/page.tsx` | Create — 403 error page |

---

## Task 1: Prisma Schema — Add RBAC Models

**Files:**
- Modify: `prisma/schema.prisma`

**Changes:**
- Remove `role String? @db.Text` from User
- Add `userGroups` and `userRoles` relations to User
- Add `Group`, `UserGroup`, `Role`, `GroupRole`, `UserRole`, `Permission`, `RolePermission` models
- Permission model has `key` field (stored `${resource}.${action}`) — avoids string reconstruction
- Join tables use UUID primary key + `@@unique` (not composite PK) — better future extensibility
- Add `slug` field to Role and Group
- Add indexes on all join table FK columns
- Add `createdAt`/`updatedAt` on all RBAC models

- [ ] **Step 1: Replace User model**

```prisma
model User {
  id            String    @id
  name          String    @db.Text
  email         String
  emailVerified Boolean   @default(false)
  image         String?   @db.Text
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  sessions      Session[]
  accounts      Account[]
  profile       Profile?
  reviews       Review[]
  bookings      Booking[]

  // RBAC
  userGroups    UserGroup[]
  userRoles     UserRole[]

  @@unique([email])
  @@map("user")
}
```

Remove the line: `role String? @db.Text`

- [ ] **Step 2: Add RBAC models after User model**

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

  @@map("auth_group")
}

model UserGroup {
  id        String   @id @default(uuid())
  userId    String
  groupId   String
  createdAt DateTime @default(now())

  user    User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@unique([userId, groupId])
  @@index([userId])
  @@index([groupId])
  @@map("auth_user_group")
}

model Role {
  id          String            @id @default(uuid())
  slug        String            @unique
  name        String            @unique
  description String?
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt

  permissions RolePermission[]
  groupRoles  GroupRole[]
  userRoles   UserRole[]

  @@map("auth_role")
}

model GroupRole {
  id        String   @id @default(uuid())
  groupId   String
  roleId    String
  createdAt DateTime @default(now())

  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)
  role    Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@unique([groupId, roleId])
  @@index([groupId])
  @@index([roleId])
  @@map("auth_group_role")
}

// Direct user→role assignment (bypasses groups for exceptional cases)
model UserRole {
  id        String   @id @default(uuid())
  userId    String
  roleId    String
  createdAt DateTime @default(now())

  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  role   Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@unique([userId, roleId])
  @@index([userId])
  @@index([roleId])
  @@map("auth_user_role")
}

model Permission {
  id        String   @id @default(uuid())
  resource  String
  action    String
  key       String   @unique  // e.g. "users.view", "users.*", "admin.access"
  createdAt DateTime @default(now())

  rolePermissions RolePermission[]

  @@map("auth_permission")
}

model RolePermission {
  id        String   @id @default(uuid())
  roleId    String
  permissionId String
  createdAt DateTime @default(now())

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@unique([roleId, permissionId])
  @@index([roleId])
  @@index([permissionId])
  @@map("auth_role_permission")
}
```

Key points:
- `Permission.key` stores the full permission string (`"users.view"`, `"users.*"`) — avoids `${resource}.${action}` reconstruction
- All join tables use UUID `@id` + `@@unique` (not composite PK) — easier to add `assignedBy`, `expiresAt` later
- All join tables have indexes on FK columns for query performance
- All RBAC models have `createdAt`/`updatedAt`

- [ ] **Step 3: Run Prisma validation**

Run: `npx prisma validate`
Expected: Schema is valid

- [ ] **Step 4: Generate migration**

Run: `npx prisma migrate dev --name add_rbac_tables`
Expected: Migration created in `prisma/migrations/`

---

## Task 2: Permission Definitions Data File

**Files:**
- Create: `lib/auth/permissions-seed.ts`

- `PERMISSION_DEFINITIONS` — raw seed array for `prisma.permission.createMany()`
- `PERMISSIONS` — typed constants object (e.g., `PERMISSIONS.USERS_DELETE`) for use in code
- `permission()` helper — for one-off type-safe permission construction

- [ ] **Step 1: Create `lib/auth/permissions-seed.ts`**

```typescript
/**
 * Raw permission definitions — used by seed.ts to populate the Permission table.
 * Adding a new permission = add an entry here.
 */
export const PERMISSION_DEFINITIONS = [
  // users
  { resource: 'users', action: 'view', key: 'users.view' },
  { resource: 'users', action: 'create', key: 'users.create' },
  { resource: 'users', action: 'update', key: 'users.update' },
  { resource: 'users', action: 'delete', key: 'users.delete' },
  { resource: 'users', action: '*', key: 'users.*' },
  // bookings
  { resource: 'bookings', action: 'view', key: 'bookings.view' },
  { resource: 'bookings', action: 'create', key: 'bookings.create' },
  { resource: 'bookings', action: 'update', key: 'bookings.update' },
  { resource: 'bookings', action: 'delete', key: 'bookings.delete' },
  { resource: 'bookings', action: '*', key: 'bookings.*' },
  // reports
  { resource: 'reports', action: 'view', key: 'reports.view' },
  // settings
  { resource: 'settings', action: 'view', key: 'settings.view' },
  { resource: 'settings', action: 'update', key: 'settings.update' },
  { resource: 'settings', action: '*', key: 'settings.*' },
  // customers
  { resource: 'customers', action: 'view', key: 'customers.view' },
  // profile
  { resource: 'profile', action: 'view', key: 'profile.view' },
  { resource: 'profile', action: 'update', key: 'profile.update' },
  // access (route guards — explicit)
  { resource: 'admin', action: 'access', key: 'admin.access' },
  { resource: 'staff', action: 'access', key: 'staff.access' },
] as const;

export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];

/**
 * Typed permission string, e.g. "users.delete"
 * Use permission() helper for one-off construction, or use PERMISSIONS constants.
 */
export type PermissionString = PermissionDefinition['key'];

/**
 * Helper to create a type-safe permission string.
 * Use for one-off permissions not covered by constants.
 *
 * @example
 * permission('users', 'delete')  // → "users.delete"
 */
export function permission(
  resource: PermissionDefinition['resource'],
  action: PermissionDefinition['action']
): PermissionString {
  return `${resource}.${action}` as PermissionString;
}

/**
 * Typed permission constants — use these instead of string literals.
 * Eliminates typos and provides autocomplete.
 *
 * @example
 * requirePermission(PERMISSIONS.USERS_DELETE)
 * hasPermission(perms, PERMISSIONS.BOOKINGS_VIEW)
 */
export const PERMISSIONS = {
  USERS_VIEW: 'users.view' as PermissionString,
  USERS_CREATE: 'users.create' as PermissionString,
  USERS_UPDATE: 'users.update' as PermissionString,
  USERS_DELETE: 'users.delete' as PermissionString,
  USERS_ALL: 'users.*' as PermissionString,

  BOOKINGS_VIEW: 'bookings.view' as PermissionString,
  BOOKINGS_CREATE: 'bookings.create' as PermissionString,
  BOOKINGS_UPDATE: 'bookings.update' as PermissionString,
  BOOKINGS_DELETE: 'bookings.delete' as PermissionString,
  BOOKINGS_ALL: 'bookings.*' as PermissionString,

  REPORTS_VIEW: 'reports.view' as PermissionString,

  SETTINGS_VIEW: 'settings.view' as PermissionString,
  SETTINGS_UPDATE: 'settings.update' as PermissionString,
  SETTINGS_ALL: 'settings.*' as PermissionString,

  CUSTOMERS_VIEW: 'customers.view' as PermissionString,

  PROFILE_VIEW: 'profile.view' as PermissionString,
  PROFILE_UPDATE: 'profile.update' as PermissionString,

  ADMIN_ACCESS: 'admin.access' as PermissionString,
  STAFF_ACCESS: 'staff.access' as PermissionString,
} as const;

export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Role → permission keys mapping for seed.
 * admin.access and staff.access are explicitly listed (not derived from role name).
 */
export const ROLE_PERMISSION_KEYS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'staff.access',
  ],
  staff: [
    'customers.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
    'staff.access',
  ],
  customer: [
    'profile.view', 'profile.update',
    'bookings.create', 'bookings.view',
  ],
} as const;
```

---

## Task 3: Centralized Session Helper

**Files:**
- Create: `lib/auth/session.ts`

- [ ] **Step 1: Create `lib/auth/session.ts`**

```typescript
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

type SessionUser = typeof auth.$Infer.Session.User;

/**
 * Get current session. Use this instead of calling auth.api.getSession() directly.
 * Centralizes session retrieval for consistency.
 */
export async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * Get current user from session. Returns null if not authenticated.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getCurrentSession();
  return session?.user ?? null;
}
```

---

## Task 4: Permission Helper (with Request Cache + Deduplication)

**Files:**
- Create: `lib/auth/permissions.ts`

- [ ] **Step 1: Create `lib/auth/permissions.ts`**

```typescript
import { prisma } from '@/lib/prisma';
import { cache } from 'react';
import type { PermissionString } from './permissions-seed';

/**
 * Get all permissions for a user (cached per request).
 * Uses React cache() so multiple calls within the same request = 1 DB query.
 * Deduplicates via Set() in case user has multiple groups/roles with overlapping perms.
 * Queries from User downward (user → groups → roles → permissions) for cleaner Prisma navigation.
 */
export const getUserPermissions = cache(async (userId: string): Promise<PermissionString[]> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userGroups: {
        include: {
          group: {
            include: {
              groupRoles: {
                include: {
                  role: {
                    include: {
                      permissions: {
                        include: {
                          permission: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      userRoles: {
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) return [];

  const permSet = new Set<PermissionString>();

  // Collect from group-based roles
  for (const ug of user.userGroups) {
    for (const gr of ug.group.groupRoles) {
      for (const rp of gr.role.permissions) {
        permSet.add(rp.permission.key as PermissionString);
      }
    }
  }

  // Collect from direct role assignments
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      permSet.add(rp.permission.key as PermissionString);
    }
  }

  return [...permSet];
});

/**
 * Check if a user has a specific permission.
 * Use this in server actions and page components.
 * Supports wildcard: "users.*" covers "users.view", "users.delete", etc.
 */
export async function can(userId: string, perm: PermissionString): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}

/**
 * Synchronous permission check — use when you already have the permission list.
 * Supports wildcard: "users.*" covers "users.view", etc.
 */
export function hasPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  if (userPerms.includes(needed)) return true;

  // Wildcard check: "users.*" covers "users.view"
  const [resource] = needed.split('.') as [string, string];
  if (userPerms.includes(`${resource}.*` as PermissionString)) return true;

  return false;
}

/**
 * Check if a user has ANY of the given permissions.
 * Returns true if at least one permission is satisfied.
 *
 * @example
 * hasAnyPermission(perms, [PERMISSIONS.USERS_VIEW, PERMISSIONS.USERS_UPDATE])
 */
export function hasAnyPermission(
  userPerms: PermissionString[],
  needed: PermissionString[]
): boolean {
  return needed.some((perm) => hasPermission(userPerms, perm));
}

/**
 * Check if a user has ALL of the given permissions.
 * Returns true if every permission is satisfied.
 *
 * @example
 * hasAllPermissions(perms, [PERMISSIONS.BOOKINGS_VIEW, PERMISSIONS.BOOKINGS_UPDATE])
 */
export function hasAllPermissions(
  userPerms: PermissionString[],
  needed: PermissionString[]
): boolean {
  return needed.every((perm) => hasPermission(userPerms, perm));
}
```

---

## Task 5: Authorization Actions (Wrappers)

**Files:**
- Create: `lib/auth/actions.ts`

- [ ] **Step 1: Create `lib/auth/actions.ts`**

```typescript
import { getCurrentSession } from './session';
import { can } from './permissions';
import { redirect } from 'next/navigation';
import type { PermissionString } from './permissions-seed';

/**
 * Get current session user. Redirects to /auth/login if not authenticated.
 */
export async function requireAuth() {
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect('/auth/login');
  }
  return session;
}

/**
 * Require a specific permission. Redirects to /forbidden if denied.
 * Use this in server actions and page components.
 */
export async function requirePermission(perm: PermissionString) {
  const session = await requireAuth();
  const allowed = await can(session.user.id, perm);
  if (!allowed) {
    redirect('/forbidden');
  }
  return session;
}

/**
 * Require admin access (admin.access permission).
 * Convenience wrapper — use PERMISSIONS.ADMIN_ACCESS for type safety.
 */
export async function requireAdmin() {
  return requirePermission('admin.access' as PermissionString);
}

/**
 * Require staff access (staff.access permission).
 * Convenience wrapper — use PERMISSIONS.STAFF_ACCESS for type safety.
 */
export async function requireStaff() {
  return requirePermission('staff.access' as PermissionString);
}
```

Usage in page:

```typescript
// app/admin/users/page.tsx
import { requireAdmin } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

export default async function AdminUsersPage() {
  await requireAdmin();
  // page content...
}
```

Usage in server action:

```typescript
// lib/actions/admin/user-actions.ts
'use server';
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

export async function deleteUserAction(userId: string) {
  await requirePermission(PERMISSIONS.USERS_DELETE);
  // proceed...
}
```

---

## Task 6: Server-Side Permissions via Context (No Client DB Calls)

**Files:**
- Create: `lib/auth/context.tsx`
- Create: `components/auth/can.tsx`

- [ ] **Step 1: Create `lib/auth/context.tsx`**

```typescript
'use client';

import { createContext, useContext } from 'react';
import type { PermissionString } from './permissions-seed';

interface PermissionsContextValue {
  permissions: PermissionString[];
  hasPermission: (permission: PermissionString) => boolean;
}

export const PermissionsContext = createContext<PermissionsContextValue>({
  permissions: [],
  hasPermission: () => false,
});

interface PermissionsProviderProps {
  permissions: PermissionString[];
  children: React.ReactNode;
}

/**
 * Server component sets permissions — client components consume via context.
 * No DB calls from client.
 */
export function PermissionsProvider({ permissions, children }: PermissionsProviderProps) {
  const hasPermission = (permission: PermissionString) => {
    if (permissions.includes(permission)) return true;
    const [resource] = permission.split('.') as [string, string];
    if (permissions.includes(`${resource}.*` as PermissionString)) return true;
    return false;
  };

  return (
    <PermissionsContext.Provider value={{ permissions, hasPermission }}>
      {children}
    </PermissionsContext.Provider>
  );
}

/**
 * Hook for client components to check permissions synchronously.
 * No async calls — permissions come from context (set by server layout).
 */
export function usePermissions() {
  return useContext(PermissionsContext);
}
```

- [ ] **Step 2: Create `components/auth/can.tsx`**

```tsx
'use client';

import { usePermissions } from '@/lib/auth/context';
import type { PermissionString } from '@/lib/auth/permissions-seed';

interface CanProps {
  permission: PermissionString;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Conditional rendering based on permission (synchronous, from context).
 * NOTE: UI hiding only — always enforce permissions server-side.
 *
 * @example
 * <Can permission={PERMISSIONS.USERS_DELETE} fallback={<DisabledButton />}>
 *   <DeleteButton />
 * </Can>
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { hasPermission } = usePermissions();

  if (hasPermission(permission)) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
```

- [ ] **Step 3: Update root layout to provide permissions context**

Find the root layout. Add:

```typescript
import { getCurrentSession } from '@/lib/auth/session';
import { getUserPermissions } from '@/lib/auth/permissions';
import { PermissionsProvider } from '@/lib/auth/context';
import type { PermissionString } from '@/lib/auth/permissions-seed';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentSession();

  let permissions: PermissionString[] = [];
  if (session?.user?.id) {
    permissions = await getUserPermissions(session.user.id);
  }

  return (
    <html lang="en">
      <body>
        <PermissionsProvider permissions={permissions}>
          {children}
        </PermissionsProvider>
      </body>
    </html>
  );
}
```

---

## Task 7: Lightweight Session DTO

**Files:**
- Modify: `lib/dto/user.ts` and `data/user-dto.ts`

- [ ] **Step 1: Replace `lib/dto/user.ts`**

```typescript
/**
 * Lightweight session user — does NOT include permissions.
 * Permissions are fetched separately via getUserPermissions() / can().
 */
export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}
```

- [ ] **Step 2: Update `data/user-dto.ts`**

```typescript
import { getCurrentSession } from '@/lib/auth/session';

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
```

Remove `getAdminUserDTO`, `getStaffUserDTO`, `getCustomerUserDTO` if they exist.

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 8: Update `lib/auth.ts` — Remove Simple Role Config

**Files:**
- Modify: `lib/auth.ts`

- [ ] **Step 1: Remove `additionalFields.role`**

Replace:
```typescript
user: {
  additionalFields: {
    role: {
      type: 'string',
      required: false,
      defaultValue: 'customer',
      input: false,
    },
  },
},
```

With:
```typescript
user: {},
```

- [ ] **Step 2: Verify auth still works**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 9: Prisma Seed — Full RBAC Seed (Transactional)

**Files:**
- Modify: `prisma/seed.ts`

**All RBAC seed wrapped in transaction.** Includes `super-admin` role for future-proofing.

- [ ] **Step 1: Import permission definitions**

```typescript
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../lib/auth/permissions-seed';
```

- [ ] **Step 2: Wrap RBAC seed in a transaction**

```typescript
await prisma.$transaction(async (tx) => {
  // 0. Seed RBAC — Permissions (using key field)
  const permissionRecords: { key: string; id: string }[] = [];
  for (const perm of PERMISSION_DEFINITIONS) {
    const record = await tx.permission.upsert({
      where: { key: perm.key },
      update: {},
      create: { resource: perm.resource, action: perm.action, key: perm.key },
    });
    permissionRecords.push({ key: record.key, id: record.id });
  }

  const permByKey = (key: string) =>
    permissionRecords.find((p) => p.key === key)!.id;

  // 0b. Seed RBAC — Roles (using slugs)
  const adminRole = await tx.role.upsert({
    where: { slug: 'admin' },
    update: {},
    create: { slug: 'admin', name: 'Administrator' },
  });

  const superAdminRole = await tx.role.upsert({
    where: { slug: 'super-admin' },
    update: {},
    create: { slug: 'super-admin', name: 'Super Admin' },
  });

  const staffRole = await tx.role.upsert({
    where: { slug: 'staff' },
    update: {},
    create: { slug: 'staff', name: 'Staff' },
  });

  const customerRole = await tx.role.upsert({
    where: { slug: 'customer' },
    update: {},
    create: { slug: 'customer', name: 'Customer' },
  });

  // 0c. Seed RBAC — Groups (using slugs)
  const adminGroup = await tx.group.upsert({
    where: { slug: 'administrators' },
    update: {},
    create: { slug: 'administrators', name: 'Administrators', description: 'Admin users' },
  });

  const superAdminGroup = await tx.group.upsert({
    where: { slug: 'super-admins' },
    update: {},
    create: { slug: 'super-admins', name: 'Super Admins', description: 'Super admin users' },
  });

  const staffGroup = await tx.group.upsert({
    where: { slug: 'staff-team' },
    update: {},
    create: { slug: 'staff-team', name: 'Staff Team', description: 'Staff users' },
  });

  const customerGroup = await tx.group.upsert({
    where: { slug: 'customers' },
    update: {},
    create: { slug: 'customers', name: 'Customers', description: 'Customer users' },
  });

  // 0d. Seed RBAC — GroupRoles
  for (const [group, role] of [
    [adminGroup, adminRole],
    [superAdminGroup, superAdminRole],
    [staffGroup, staffRole],
    [customerGroup, customerRole],
  ]) {
    await tx.groupRole.upsert({
      where: { groupId_roleId: { groupId: group.id, roleId: role.id } },
      update: {},
      create: { groupId: group.id, roleId: role.id },
    });
  }

  // 0e. Seed RBAC — RolePermissions
  async function seedRolePermissions(roleKey: keyof typeof ROLE_PERMISSION_KEYS, roleId: string) {
    const keys = ROLE_PERMISSION_KEYS[roleKey];
    for (const key of keys) {
      await tx.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId, permissionId: permByKey(key) },
        },
        update: {},
        create: { roleId, permissionId: permByKey(key) },
      });
    }
  }

  await seedRolePermissions('admin', adminRole.id);
  await seedRolePermissions('super-admin', superAdminRole.id);
  await seedRolePermissions('staff', staffRole.id);
  await seedRolePermissions('customer', customerRole.id);

  // 0f. Seed admin user
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (adminEmail && adminPassword && !(await tx.user.findUnique({ where: { email: adminEmail } }))) {
    const { hashPassword } = await import('better-auth/crypto');
    const { generateId } = await import('@better-auth/core/utils/id');

    const admin = await tx.user.create({
      data: {
        id: generateId(),
        email: adminEmail,
        name: 'Admin',
        userGroups: {
          create: {
            group: { connect: { slug: 'administrators' } },
          },
        },
      },
    });

    await tx.account.create({
      data: {
        id: generateId(),
        userId: admin.id,
        accountId: admin.email,
        providerId: 'credential',
        password: await hashPassword(adminPassword),
      },
    });
  }

  // 0g. Seed staff user
  const staffEmail = process.env.STAFF_EMAIL;
  const staffPassword = process.env.STAFF_PASSWORD;

  if (staffEmail && staffPassword && !(await tx.user.findUnique({ where: { email: staffEmail } }))) {
    const { hashPassword } = await import('better-auth/crypto');
    const { generateId } = await import('@better-auth/core/utils/id');

    const staff = await tx.user.create({
      data: {
        id: generateId(),
        email: staffEmail,
        name: 'Staff',
        userGroups: {
          create: {
            group: { connect: { slug: 'staff-team' } },
          },
        },
      },
    });

    await tx.account.create({
      data: {
        id: generateId(),
        userId: staff.id,
        accountId: staff.email,
        providerId: 'credential',
        password: await hashPassword(staffPassword),
      },
    });
  }

  // 0h. Seed test user in Customers group
  if (!(await tx.user.findUnique({ where: { id: 'user-1' } }))) {
    await tx.user.create({
      data: {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        userGroups: {
          create: {
            group: { connect: { slug: 'customers' } },
          },
        },
      },
    });
  }
});
```

- [ ] **Step 3: Verify seed runs**

Run: `npx prisma db seed`
Expected: Seed completes atomically

---

## Task 10: Customer Signup — Use Better Auth (Idempotent Group Assignment)

**Files:**
- Modify: `lib/actions/auth-actions.ts`

**Signup is idempotent:** If `auth.api.signUpEmail()` succeeds but the subsequent UserGroup creation fails, re-running the operation should not error out.

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

- [ ] **Step 2: Replace signup with Better Auth + idempotent UserGroup assignment**

```typescript
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function signup(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string;

  // Use Better Auth for user creation
  const result = await auth.api.signUpEmail({
    body: { email, password, name },
  });

  if (result.user) {
    // Assign to Customers group idempotently (upsert — safe to retry)
    await prisma.userGroup.upsert({
      where: {
        userId_groupId: {
          userId: result.user.id,
          // We need the groupId — look it up by slug
          groupId: (
            await prisma.group.findUnique({ where: { slug: 'customers' } })
          )?.id,
        },
      },
      update: {},
      create: {
        userId: result.user.id,
        group: { connect: { slug: 'customers' } },
      },
    });
  }

  return { success: true };
}
```

**Note:** If `auth.api.signUpEmail()` doesn't return the user directly, fetch it via `prisma.user.findUnique({ where: { email } })` first.

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 11: 403 Forbidden Page

**Files:**
- Create: `app/forbidden/page.tsx`

- [ ] **Step 1: Create `app/forbidden/page.tsx`**

```tsx
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="text-center space-y-4">
        <h1 className="text-6xl font-bold">403</h1>
        <h2 className="text-2xl font-semibold">Access Forbidden</h2>
        <p className="text-muted-foreground max-w-md">
          You do not have permission to access this page.
          If you believe this is an error, contact your administrator.
        </p>
        <div className="flex gap-4 justify-center pt-4">
          <Button asChild variant="default">
            <Link href="/">Go Home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/auth/login">Sign In</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
```

---

## Task 12: Middleware (Lightweight — Session Check Only)

**Files:**
- Create: `middleware.ts`

- [ ] **Step 1: Create `middleware.ts`**

```typescript
import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  // /admin/** and /staff/** require authentication only.
  // Permission checks are done in server actions/pages.
  // Middleware does NOT query the database.

  if (path.startsWith('/admin') || path.startsWith('/staff')) {
    if (!session) {
      const loginPath = path.startsWith('/admin')
        ? '/auth/admin/login'
        : '/auth/staff/login';
      return NextResponse.redirect(new URL(loginPath, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/staff/:path*'],
};
```

- [ ] **Step 2: Verify middleware compiles**

Run: `npx tsc --noEmit middleware.ts`
Expected: No errors

---

## Task 13: Verify End-to-End

- [ ] **Step 1: Run migration**

Run: `npx prisma migrate dev --name add_rbac_tables`

- [ ] **Step 2: Run seed**

Run: `npx prisma db seed`

- [ ] **Step 3: Start dev server**

Run: `npm run dev`

- [ ] **Step 4–7: Test login flows, auth, permissions**

---

## Spec Coverage Check

| Spec Section | Tasks |
|-------------|-------|
| Database Schema (UUID PKs, `key` field, indexes, timestamps, slugs, UserRole) | Task 1 |
| `PERMISSION_DEFINITIONS` + `PERMISSIONS` constants + `permission()` helper | Task 2 |
| Centralized session helper (`getCurrentSession()`) | Task 3 |
| Permission Helper (`can()`, `hasAnyPermission()`, `hasAllPermissions()`, `getUserPermissions()` with cache) | Task 4 |
| Authorization actions (`requireAuth()`, `requireAdmin()`, `requireStaff()`) | Task 5 |
| Server-side permissions via Context + `<Can>` component | Task 6 |
| Session DTO (lightweight, no permissions) | Task 7 |
| Remove `additionalFields.role` | Task 8 |
| Seed (groups, roles incl. super-admin, permissions, transactional) | Task 9 |
| Customer signup via Better Auth + idempotent UserGroup upsert | Task 10 |
| 403 Forbidden page | Task 11 |
| Middleware (lightweight — session only) | Task 12 |

## Out of Scope (Deferred)

- Resource table normalization
- Admin UI for managing permissions
- Ownership checks
- Audit trail on UserRole/GroupRole
- Role hierarchy/inheritance
- Role enabled/disabled flag
