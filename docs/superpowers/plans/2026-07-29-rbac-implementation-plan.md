# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission, with optional direct UserRole assignments.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, permission)` with request-scoped caching. Middleware performs lightweight session checks only (no DB calls). Login pages unchanged.

**Key design decisions (v4 — final):**
1. **Middleware stays lightweight** — session check only, no DB queries.
2. **Permissions deduplicated and request-cached** — `cache()` from React avoids N+1 queries per request.
3. **Session DTO is lightweight** — does NOT load permissions.
4. **Signup uses Better Auth** — `auth.api.signUpEmail()` then add UserGroup in a transaction. Do NOT bypass Better Auth for user creation.
5. **403 page** — authenticated but unauthorized users get a proper error page.
6. **Wildcard permissions seeded** — `users.*`, `bookings.*` etc. exist in DB.
7. **`UserRole` model** — direct user→role assignment alongside group-based assignment.
8. **`requireAdmin()`/`requireStaff()` wrappers** — reduce forgotten permission checks.
9. **Server-side permissions via Context** — permissions fetched in server layout, passed to client via Context.
10. **Typed permission helpers** — `permission('users', 'delete')` and typed `PERMISSIONS` constants object.
11. **Explicit permissions** — `admin.access` and `staff.access` stored as actual permissions in DB, NOT derived from role names.
12. **RBAC seed wrapped in transaction** — all-or-nothing seeding.
13. **Indexes on all join tables** — for query performance as data grows.
14. **Timestamps on all RBAC tables** — `createdAt`/`updatedAt`.
15. **Role/Group slugs** — stable identifiers, not display names.
16. **Centralized session** — `getCurrentSession()` wrapper.

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL, React's `cache()`

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, remove `role` field, add indexes + timestamps, add slug to Role/Group |
| `lib/auth/permissions-seed.ts` | Create — permission definitions as typed data + constants |
| `lib/auth/session.ts` | Create — `getCurrentSession()` wrapper |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()` (cached, deduplicated), `hasPermission()` |
| `lib/auth/actions.ts` | Create — `requireAuth()`, `requirePermission()`, `requireAdmin()`, `requireStaff()` |
| `lib/auth/context.tsx` | Create — `PermissionsContext` provider for client components |
| `components/auth/can.tsx` | Create — `<Can>` server-aware component |
| `lib/dto/user.ts` | Replace — lightweight `SessionUserDTO` without permissions |
| `data/user-dto.ts` | Modify — use `getCurrentSession()` |
| `prisma/seed.ts` | Modify — seed all RBAC tables in a transaction with explicit permissions |
| `middleware.ts` | Create — lightweight session check only (no DB) |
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
- Add `slug` field to Role and Group (stable identifier, not display name)
- Add indexes on all join tables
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
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  userGroups  UserGroup[]
  groupRoles  GroupRole[]

  @@map("auth_group")
}

model UserGroup {
  userId  String
  groupId String

  user    User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

  createdAt DateTime @default(now())

  @@id([userId, groupId])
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
  groupId String
  roleId  String

  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)
  role    Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  createdAt DateTime @default(now())

  @@id([groupId, roleId])
  @@index([groupId])
  @@index([roleId])
  @@map("auth_group_role")
}

// Direct user→role assignment (bypasses groups for exceptional cases like "Acting Manager")
model UserRole {
  userId String
  roleId String

  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  role   Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  createdAt DateTime @default(now())

  @@id([userId, roleId])
  @@index([userId])
  @@index([roleId])
  @@map("auth_user_role")
}

model Permission {
  id        String   @id @default(uuid())
  resource  String
  action    String
  createdAt DateTime @default(now())

  @@unique([resource, action])
  @@map("auth_permission")
}

model RolePermission {
  roleId       String
  permissionId String

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  createdAt DateTime @default(now())

  @@id([roleId, permissionId])
  @@index([roleId])
  @@index([permissionId])
  @@map("auth_role_permission")
}
```

Key points:
- All join tables have indexes on `userId`/`groupId`/`roleId` columns for query performance
- All RBAC models have `createdAt`/`updatedAt` timestamps
- Role and Group have both `slug` (stable identifier for code) and `name` (display name)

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

**`admin.access` and `staff.access` are explicit permissions stored in the database** — NOT derived from role names. This ensures renaming a role does not break authorization.

- [ ] **Step 1: Create `lib/auth/permissions-seed.ts`**

```typescript
/**
 * All application permissions as typed data.
 * Adding a new permission = add an entry here.
 */
export const PERMISSIONS = [
  // users
  { resource: 'users', action: 'view' },
  { resource: 'users', action: 'create' },
  { resource: 'users', action: 'update' },
  { resource: 'users', action: 'delete' },
  { resource: 'users', action: '*' },          // wildcard
  // bookings
  { resource: 'bookings', action: 'view' },
  { resource: 'bookings', action: 'create' },
  { resource: 'bookings', action: 'update' },
  { resource: 'bookings', action: 'delete' },
  { resource: 'bookings', action: '*' },       // wildcard
  // reports
  { resource: 'reports', action: 'view' },
  // settings
  { resource: 'settings', action: 'view' },
  { resource: 'settings', action: 'update' },
  { resource: 'settings', action: '*' },        // wildcard
  // customers
  { resource: 'customers', action: 'view' },
  // profile
  { resource: 'profile', action: 'view' },
  { resource: 'profile', action: 'update' },
  // access (route guards — explicit, NOT derived from role names)
  { resource: 'admin', action: 'access' },
  { resource: 'staff', action: 'access' },
] as const;

export type PermissionDefinition = (typeof PERMISSIONS)[number];

/**
 * Typed permission string, e.g. "users.delete"
 * Use permission() helper for type-safe construction.
 */
export type PermissionString = `${PermissionDefinition['resource']}.${PermissionDefinition['action']}`;

/**
 * Helper to create a type-safe permission string.
 *
 * @example
 * permission('users', 'delete')  // → "users.delete"
 * permission('bookings', '*')    // → "bookings.*"
 */
export function permission(
  resource: PermissionDefinition['resource'],
  action: PermissionDefinition['action']
): PermissionString {
  return `${resource}.${action}` as PermissionString;
}

/**
 * Typed permission constants — eliminates repeated string construction.
 * Use these instead of calling permission() repeatedly.
 *
 * @example
 * requirePermission(PERMISSIONS.USERS_DELETE)
 * hasPermission(perms, PERMISSIONS.USERS_DELETE)
 */
export const PERMISSIONS_CONSTANTS = {
  USERS_VIEW: permission('users', 'view'),
  USERS_CREATE: permission('users', 'create'),
  USERS_UPDATE: permission('users', 'update'),
  USERS_DELETE: permission('users', 'delete'),
  USERS_ALL: permission('users', '*'),

  BOOKINGS_VIEW: permission('bookings', 'view'),
  BOOKINGS_CREATE: permission('bookings', 'create'),
  BOOKINGS_UPDATE: permission('bookings', 'update'),
  BOOKINGS_DELETE: permission('bookings', 'delete'),
  BOOKINGS_ALL: permission('bookings', '*'),

  REPORTS_VIEW: permission('reports', 'view'),

  SETTINGS_VIEW: permission('settings', 'view'),
  SETTINGS_UPDATE: permission('settings', 'update'),
  SETTINGS_ALL: permission('settings', '*'),

  CUSTOMERS_VIEW: permission('customers', 'view'),

  PROFILE_VIEW: permission('profile', 'view'),
  PROFILE_UPDATE: permission('profile', 'update'),

  ADMIN_ACCESS: permission('admin', 'access'),
  STAFF_ACCESS: permission('staff', 'access'),
} as const;

export type PermissionConstant = (typeof PERMISSIONS_CONSTANTS)[keyof typeof PERMISSIONS_CONSTANTS];

export const ROLE_PERMISSIONS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access',  // explicit — NOT derived from role name
  ],
  staff: [
    'customers.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
    'staff.access',  // explicit — NOT derived from role name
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
 * Centralizes session retrieval for consistency and easier refactoring.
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
 */
export const getUserPermissions = cache(async (userId: string): Promise<PermissionString[]> => {
  const rolePermissions = await prisma.rolePermission.findMany({
    where: {
      OR: [
        // From group-based roles
        {
          role: {
            groupRoles: {
              some: {
                group: {
                  userGroups: {
                    some: { userId },
                  },
                },
              },
            },
          },
        },
        // From direct user-role assignments
        {
          role: {
            userRoles: {
              some: { userId },
            },
          },
        },
      ],
    },
    include: {
      permission: true,
    },
  });

  // Deduplicate — user may belong to multiple groups or have direct role assignments
  const permissionStrings = rolePermissions.map(
    (rp) => `${rp.permission.resource}.${rp.permission.action}` as PermissionString
  );

  return [...new Set(permissionStrings)];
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
 * Supports wildcard: "users.*" covers "users.view", "users.delete", etc.
 */
export function hasPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  if (userPerms.includes(needed)) return true;

  // Wildcard check: "users.*" covers "users.view"
  const [resource, action] = needed.split('.') as [string, string];
  if (userPerms.includes(`${resource}.*` as PermissionString)) return true;

  return false;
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
 * Convenience wrapper to avoid forgetting permission checks on admin pages.
 */
export async function requireAdmin() {
  return requirePermission('admin.access' as PermissionString);
}

/**
 * Require staff access (staff.access permission).
 * Convenience wrapper to avoid forgetting permission checks on staff pages.
 */
export async function requireStaff() {
  return requirePermission('staff.access' as PermissionString);
}
```

Usage in page:

```typescript
// app/admin/users/page.tsx
import { requireAdmin } from '@/lib/auth/actions';

export default async function AdminUsersPage() {
  await requireAdmin(); // redirects to /forbidden if not admin
  // page content...
}
```

Usage in server action:

```typescript
// lib/actions/admin/user-actions.ts
'use server';
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS_CONSTANTS } from '@/lib/auth/permissions-seed';

export async function deleteUserAction(userId: string) {
  await requirePermission(PERMISSIONS_CONSTANTS.USERS_DELETE);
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
    const [resource, action] = permission.split('.') as [string, string];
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
 * <Can permission={PERMISSIONS_CONSTANTS.USERS_DELETE} fallback={<DisabledButton />}>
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

Find the root layout (`app/layout.tsx` or the outermost layout). Add:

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

## Task 7: Lightweight Session DTO (No DB Query)

**Files:**
- Modify: `lib/dto/user.ts` and `data/user-dto.ts`

- [ ] **Step 1: Replace `lib/dto/user.ts` with lightweight DTO**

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

Use `getCurrentSession()` from `lib/auth/session.ts` instead of calling `auth.api.getSession()` directly.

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

- [ ] **Step 1: Remove `additionalFields.role` from auth config**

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

**All RBAC seed is wrapped in a transaction.** `admin.access` and `staff.access` are explicitly seeded as permissions — NOT derived from role names.

- [ ] **Step 1: Import permission definitions**

At the top of `prisma/seed.ts`:

```typescript
import { PERMISSIONS, ROLE_PERMISSIONS } from '../lib/auth/permissions-seed';
```

- [ ] **Step 2: Wrap RBAC seed in a transaction**

Replace all RBAC-related operations with:

```typescript
// Wrap ALL RBAC operations in a transaction — all or nothing
await prisma.$transaction(async (tx) => {
  // 0. Seed RBAC — Permissions
  const permissions: { resource: string; action: string; id: string }[] = [];
  for (const perm of PERMISSIONS) {
    permissions.push(
      await tx.permission.upsert({
        where: { resource_action: { resource: perm.resource, action: perm.action } },
        update: {},
        create: { resource: perm.resource, action: perm.action },
      })
    );
  }

  const permId = (resource: string, action: string) =>
    permissions.find((p) => p.resource === resource && p.action === action)!.id;

  // 0b. Seed RBAC — Roles (using slugs for stable identifiers)
  const adminRole = await tx.role.upsert({
    where: { slug: 'admin' },
    update: {},
    create: { slug: 'admin', name: 'Administrator' },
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
  await tx.groupRole.upsert({
    where: { groupId_roleId: { groupId: adminGroup.id, roleId: adminRole.id } },
    update: {},
    create: { groupId: adminGroup.id, roleId: adminRole.id },
  });

  await tx.groupRole.upsert({
    where: { groupId_roleId: { groupId: staffGroup.id, roleId: staffRole.id } },
    update: {},
    create: { groupId: staffGroup.id, roleId: staffRole.id },
  });

  await tx.groupRole.upsert({
    where: { groupId_roleId: { groupId: customerGroup.id, roleId: customerRole.id } },
    update: {},
    create: { groupId: customerGroup.id, roleId: customerRole.id },
  });

  // 0e. Seed RBAC — RolePermissions
  async function seedRolePermissions(roleKey: keyof typeof ROLE_PERMISSIONS, roleId: string) {
    const perms = ROLE_PERMISSIONS[roleKey];
    for (const p of perms) {
      const [resource, action] = p.split('.');
      await tx.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId, permissionId: permId(resource, action) },
        },
        update: {},
        create: { roleId, permissionId: permId(resource, action) },
      });
    }
  }

  await seedRolePermissions('admin', adminRole.id);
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
            group: {
              connect: { slug: 'administrators' },
            },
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

  // 0g. Seed staff user (same pattern)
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
            group: {
              connect: { slug: 'staff-team' },
            },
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
            group: {
              connect: { slug: 'customers' },
            },
          },
        },
      },
    });
  }
});
```

Key: Use `slug` for all lookups (not `name`). `admin.access` and `staff.access` are in `PERMISSIONS` and `ROLE_PERMISSIONS` — they are explicitly seeded.

- [ ] **Step 3: Verify seed runs**

Run: `npx prisma db seed`
Expected: Seed completes atomically

---

## Task 10: Customer Signup — Use Better Auth (Then Add UserGroup)

**Files:**
- Modify: `lib/actions/auth-actions.ts`

**Critical:** Do NOT bypass Better Auth for user creation. Use `auth.api.signUpEmail()` for signup, then add UserGroup in a transaction.

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

Find the current signup implementation.

- [ ] **Step 2: Replace signup with Better Auth + UserGroup transaction**

```typescript
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

export async function signup(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string;

  // Check if user already exists
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { errors: { email: ['User already exists'] } };
  }

  // Use Better Auth for user creation (don't bypass)
  const user = await auth.api.signUpEmail({
    body: { email, password, name },
  });

  if (user.user) {
    // After Better Auth creates the user, assign to Customers group
    // This is NOT perfectly atomic with user creation, but Better Auth
    // handles all internal state (verification tokens, plugins, etc.)
    await prisma.$transaction([
      prisma.userGroup.create({
        data: {
          userId: user.user.id,
          group: { connect: { slug: 'customers' } },
        },
      }),
    ]);
  }

  return { success: true };
}
```

Note: If `auth.api.signUpEmail()` doesn't return the created user, use `prisma.user.findUnique({ where: { email } })` to fetch it before creating the UserGroup.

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
- Create: `middleware.ts` (in project root)

- [ ] **Step 1: Create `middleware.ts`**

```typescript
import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  // /admin/** and /staff/** require authentication only.
  // Permission checks (can(userId, 'admin.access')) are done in server actions/pages.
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

Note: Authenticated users with wrong role reach the page. Server-side `requireAdmin()` / `requireStaff()` then redirects to `/forbidden`.

- [ ] **Step 2: Verify middleware compiles**

Run: `npx tsc --noEmit middleware.ts`
Expected: No errors

---

## Task 13: Verify End-to-End

- [ ] **Step 1: Run migration**

Run: `npx prisma migrate dev --name add_rbac_tables`
Expected: Migration applies successfully

- [ ] **Step 2: Run seed**

Run: `npx prisma db seed`
Expected: Seed completes atomically, all RBAC tables populated with correct permissions

- [ ] **Step 3: Start dev server**

Run: `npm run dev`

- [ ] **Step 4: Test admin login flow**

1. Visit `/auth/admin/login`
2. Login with `ADMIN_EMAIL`/`ADMIN_PASSWORD`
3. Should redirect to `/admin` successfully

- [ ] **Step 5: Test unauthorized access — unauthenticated**

1. Without logging in, visit `/admin`
2. Should redirect to `/auth/admin/login`

- [ ] **Step 6: Test unauthorized access — wrong role**

1. Login as customer at `/auth/login`
2. Visit `/admin` directly
3. Should reach page but `requireAdmin()` redirects to `/forbidden`

- [ ] **Step 7: Verify N+1 fix**

As admin, visit a page with multiple permission checks. DB query log should show only 1 permission query per request.

---

## Spec Coverage Check

| Spec Section | Tasks |
|---------------|-------|
| Database Schema (including UserRole, indexes, timestamps, slugs) | Task 1 |
| Permission definitions as typed data + constants | Task 2 |
| Centralized session helper (`getCurrentSession()`) | Task 3 |
| Permission Helper (`can()`, `getUserPermissions()`) with cache + deduplication | Task 4 |
| Authorization actions (`requireAuth()`, `requireAdmin()`, `requireStaff()`) | Task 5 |
| Server-side permissions via Context (no client DB calls) | Task 6 |
| Session DTO (lightweight, no permissions) | Task 7 |
| Remove `additionalFields.role` | Task 8 |
| Seed (groups, roles, permissions, admin/staff) — transactional, explicit admin.access | Task 9 |
| Customer signup via Better Auth + UserGroup transaction | Task 10 |
| 403 Forbidden page | Task 11 |
| Middleware (lightweight — session only, no DB) | Task 12 |

## Out of Scope (Deferred)

- Resource table normalization
- Admin UI for managing permissions
- Ownership checks
- Audit trail (assignedBy, expiresAt on UserRole)
- Role hierarchy/inheritance
- Role enabled/disabled flag
