# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission, with optional direct UserRole assignments.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, permission)` with request-scoped caching. Middleware performs lightweight session checks only (no DB calls). Login pages unchanged.

**Key design decisions from review (v3):**
1. **Middleware stays lightweight** — session check only, no DB queries.
2. **Permissions deduplicated and request-cached** — `cache()` from React avoids N+1 queries per request.
3. **Session DTO is lightweight** — does NOT load permissions.
4. **Signup uses Prisma transaction** — create user via Prisma directly, then account + UserGroup atomically.
5. **403 page** — authenticated but unauthorized users get a proper error page, not a redirect loop.
6. **Wildcard permissions seeded** — `users.*`, `bookings.*` etc. exist in DB.
7. **`UserRole` model** — direct user→role assignment alongside group-based assignment.
8. **`requireAdmin()`/`requireStaff()` wrappers** — reduce forgotten permission checks.
9. **Server-side permissions via Context** — permissions fetched in server layout, passed to client via Context. No async DB calls from client.
10. **Typed permission helpers** — `permission('users', 'delete')` instead of `'users.delete'` string splitting.
11. **`admin.access` auto-derived** — any role named `'admin'` automatically grants `admin.access`.
12. **RBAC seed wrapped in transaction** — all-or-nothing seeding.

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL, React's `cache()`

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, remove `role` field, add `userGroups` and `UserRole` |
| `lib/auth/permissions-seed.ts` | Create — permission definitions as typed data |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()` (cached, deduplicated), typed `hasPermission()` |
| `lib/auth/actions.ts` | Create — `requireAuth()`, `requirePermission()`, `requireAdmin()`, `requireStaff()` |
| `lib/auth/context.tsx` | Create — `PermissionsContext` provider for client components |
| `components/auth/can.tsx` | Create — `<Can>` server-aware component |
| `lib/dto/user.ts` | Replace — lightweight `SessionUserDTO` without permissions |
| `data/user-dto.ts` | Modify — update `getSessionUserDTO()` (lightweight, no DB permission query) |
| `prisma/seed.ts` | Modify — seed all RBAC tables in a transaction |
| `middleware.ts` | Create — lightweight session check only (no DB) |
| `lib/auth.ts` | Modify — remove `additionalFields.role` config |
| `app/forbidden/page.tsx` | Create — 403 error page |

---

## Task 1: Prisma Schema — Add RBAC Models

**Files:**
- Modify: `prisma/schema.prisma` — remove `role String? @db.Text` from User, add `userGroups` and `userRoles` relations
- Add after `model User`: `Group`, `UserGroup`, `Role`, `GroupRole`, `UserRole`, `Permission`, `RolePermission`

- [ ] **Step 1: Remove `role` field from User model, add RBAC relations**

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
  userRoles     UserRole[]   // direct role assignment (exceptional cases)

  @@unique([email])
  @@map("user")
}
```

- [ ] **Step 2: Add RBAC models after User model (before Session model)**

```prisma
model Group {
  id          String       @id @default(uuid())
  name        String       @unique
  description String?

  userGroups  UserGroup[]
  groupRoles  GroupRole[]

  @@map("auth_group")
}

model UserGroup {
  userId  String
  groupId String

  user    User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@id([userId, groupId])
  @@map("auth_user_group")
}

model Role {
  id          String            @id @default(uuid())
  name        String            @unique

  permissions RolePermission[]
  groupRoles  GroupRole[]
  userRoles   UserRole[]        // direct user→role assignments

  @@map("auth_role")
}

model GroupRole {
  groupId String
  roleId  String

  group   Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)
  role    Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@id([groupId, roleId])
  @@map("auth_group_role")
}

// Direct user→role assignment (bypasses groups for exceptional cases like "Acting Manager")
model UserRole {
  userId String
  roleId String

  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  role   Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@id([userId, roleId])
  @@map("auth_user_role")
}

model Permission {
  id       String           @id @default(uuid())
  resource String
  action   String

  @@unique([resource, action])
  @@map("auth_permission")
}

model RolePermission {
  roleId       String
  permissionId String

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@map("auth_role_permission")
}
```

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

**Note:** `admin.access` and `staff.access` are NOT listed here. They are automatically derived from roles named `'admin'` and `'staff'` in the seed (Task 8).

- [ ] **Step 1: Create `lib/auth/permissions-seed.ts`**

```typescript
/**
 * All application permissions as typed data.
 * Adding a new permission = add an entry here.
 * admin.access and staff.access are auto-derived from role names — not listed here.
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
] as const;

export type PermissionDefinition = (typeof PERMISSIONS)[number];

/**
 * Typed permission string, e.g. "users.delete"
 * Use permission() helper below for type-safe construction.
 */
export type PermissionString = `${PermissionDefinition['resource']}.${PermissionDefinition['action']}`;

/**
 * Helper to create a type-safe permission string.
 * Use this instead of raw strings to get TypeScript validation.
 *
 * @example
 * permission('users', 'delete')  // → "users.delete"
 * permission('bookings', '*')     // → "bookings.*"
 */
export function permission(resource: PermissionDefinition['resource'], action: PermissionDefinition['action']): PermissionString {
  return `${resource}.${action}` as PermissionString;
}

export const ROLE_PERMISSIONS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    // admin.access is auto-derived from role name 'admin' — not listed here
  ],
  staff: [
    'customers.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
    // staff.access is auto-derived from role name 'staff' — not listed here
  ],
  customer: [
    'profile.view', 'profile.update',
    'bookings.create', 'bookings.view',
  ],
} as const;
```

---

## Task 3: Permission Helper (with Request Cache + Deduplication)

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
export async function can(userId: string, permission: PermissionString): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, permission);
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

- [ ] **Step 2: Verify file compiles**

Run: `npx tsc --noEmit lib/auth/permissions.ts`
Expected: No errors

---

## Task 4: Authorization Actions (Wrappers)

**Files:**
- Create: `lib/auth/actions.ts`

- [ ] **Step 1: Create `lib/auth/actions.ts`**

```typescript
import { auth } from '@/lib/auth';
import { can } from '@/lib/auth/permissions';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { PermissionString } from './permissions-seed';

/**
 * Get current session user. Redirects to /auth/login if not authenticated.
 */
export async function requireAuth() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    redirect('/auth/login');
  }
  return session;
}

/**
 * Require a specific permission. Redirects to /forbidden if denied.
 * Use this in server actions and page components.
 */
export async function requirePermission(permission: PermissionString) {
  const session = await requireAuth();
  const allowed = await can(session.user.id, permission);
  if (!allowed) {
    redirect('/forbidden');
  }
  return session;
}

/**
 * Require admin access.
 * Convenience wrapper — any role named "admin" gets admin.access automatically.
 */
export async function requireAdmin() {
  return requirePermission('admin.access' as PermissionString);
}

/**
 * Require staff access.
 * Convenience wrapper — any role named "staff" gets staff.access automatically.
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
import { permission } from '@/lib/auth/permissions-seed';

export async function deleteUserAction(userId: string) {
  await requirePermission(permission('users', 'delete'));
  // proceed...
}
```

---

## Task 5: Server-Side Permissions via Context (No Client DB Calls)

**Files:**
- Create: `lib/auth/context.tsx`
- Create: `components/auth/can.tsx`

**Architecture:**
```
Server Layout (layout.tsx)
  ↓
  await getUserPermissions(session.user.id)
  ↓
  <PermissionsContext.Provider permissions={permissions}>
    {children}
  </PermissionsContext.Provider>
  ↓
  Client Components
    ↓
    usePermissions() → synchronous, no DB call
    <Can> → renders based on context
```

This avoids:
- Client DB calls for permissions
- Async `useEffect` / Promise handling in `<Can>`
- `useSession` from `next-auth/react` (wrong library for Better Auth)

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
 * NOTE: UI hiding only — always enforce permissions server-side in server actions/pages.
 *
 * @example
 * <Can permission={permission('users', 'delete')} fallback={<DisabledButton />}>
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

Find the root layout (`app/layout.tsx` or `app/(authenticated)/layout.tsx`). Add:

```typescript
import { getSessionUserDTO } from '@/data/user-dto';
import { getUserPermissions } from '@/lib/auth/permissions';
import { PermissionsProvider } from '@/lib/auth/context';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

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

**Note:** If there are multiple layouts (e.g., `(public)` and `(authenticated)` route groups), the permissions provider should be in the outermost layout that wraps all authenticated pages.

- [ ] **Step 4: Verify files compile**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 6: Lightweight Session DTO (No DB Query)

**Files:**
- Modify: `lib/dto/user.ts` and `data/user-dto.ts`

- [ ] **Step 1: Replace `lib/dto/user.ts` with lightweight DTO**

```typescript
/**
 * Lightweight session user — does NOT include permissions.
 * Permissions are fetched separately via getUserPermissions() / can().
 * This avoids a DB query every time the session DTO is used.
 */
export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}
```

- [ ] **Step 2: Update `data/user-dto.ts` — simplify `getSessionUserDTO()`**

```typescript
export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}
```

- [ ] **Step 3: Remove unused DTO functions**

Remove `getAdminUserDTO`, `getStaffUserDTO`, `getCustomerUserDTO` from `data/user-dto.ts`.

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 7: Update `lib/auth.ts` — Remove Simple Role Config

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

## Task 8: Prisma Seed — Full RBAC Seed (Transactional)

**Files:**
- Modify: `prisma/seed.ts`

**All RBAC seed operations are wrapped in a single Prisma transaction** — if any step fails, the entire RBAC seed rolls back.

**`admin.access` and `staff.access` are auto-derived:** Any role whose name is `'admin'` automatically gets the `admin.access` permission (and `staff.access` for `'staff'` role). No need to seed these explicitly.

- [ ] **Step 1: Import permission definitions**

At the top of `prisma/seed.ts`, add:

```typescript
import { PERMISSIONS, ROLE_PERMISSIONS } from '../lib/auth/permissions-seed';
```

- [ ] **Step 2: Wrap RBAC seed in a transaction**

Wrap all RBAC seed operations (permissions, roles, groups, groupRoles, rolePermissions, and admin/staff/user creation) in `prisma.$transaction()`:

```typescript
// Wrap all RBAC operations in a transaction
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

  // 0b. Seed RBAC — Roles
  const adminRole = await tx.role.upsert({
    where: { name: 'admin' },
    update: {},
    create: { name: 'admin' },
  });

  const staffRole = await tx.role.upsert({
    where: { name: 'staff' },
    update: {},
    create: { name: 'staff' },
  });

  const customerRole = await tx.role.upsert({
    where: { name: 'customer' },
    update: {},
    create: { name: 'customer' },
  });

  // 0c. Seed RBAC — Groups
  const adminGroup = await tx.group.upsert({
    where: { name: 'Administrators' },
    update: {},
    create: { name: 'Administrators', description: 'Admin users' },
  });

  const staffGroup = await tx.group.upsert({
    where: { name: 'Staff Team' },
    update: {},
    create: { name: 'Staff Team', description: 'Staff users' },
  });

  const customerGroup = await tx.group.upsert({
    where: { name: 'Customers' },
    update: {},
    create: { name: 'Customers', description: 'Customer users' },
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

  // 0f. Auto-derive admin.access for admin role and staff.access for staff role
  // Any role named 'admin' automatically gets admin.access
  const adminAccessPerm = await tx.permission.upsert({
    where: { resource_action: { resource: 'admin', action: 'access' } },
    update: {},
    create: { resource: 'admin', action: 'access' },
  });

  await tx.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: adminRole.id, permissionId: adminAccessPerm.id },
    },
    update: {},
    create: { roleId: adminRole.id, permissionId: adminAccessPerm.id },
  });

  // Any role named 'staff' automatically gets staff.access
  const staffAccessPerm = await tx.permission.upsert({
    where: { resource_action: { resource: 'staff', action: 'access' } },
    update: {},
    create: { resource: 'staff', action: 'access' },
  });

  await tx.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: staffRole.id, permissionId: staffAccessPerm.id },
    },
    update: {},
    create: { roleId: staffRole.id, permissionId: staffAccessPerm.id },
  });

  // 0g. Seed admin user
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
              connect: { name: 'Administrators' },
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

  // 0h. Seed staff user (same pattern)
  // ... (similar code for staff)

  // 0i. Seed test user in Customers group
  if (!(await tx.user.findUnique({ where: { id: 'user-1' } }))) {
    await tx.user.create({
      data: {
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        userGroups: {
          create: {
            group: {
              connect: { name: 'Customers' },
            },
          },
        },
      },
    });
  }
});
```

**Important:** All RBAC operations inside `prisma.$transaction()`. If any upsert fails, the entire RBAC seed rolls back.

- [ ] **Step 3: Verify seed runs without errors**

Run: `npx prisma db seed`
Expected: Seed completes, all RBAC tables populated atomically

---

## Task 9: Customer Signup — Transactional (Create User + UserGroup)

**Files:**
- Modify: `lib/actions/auth-actions.ts`

**Critical:** Must verify Better Auth compatibility before committing to this approach. Better Auth may have internal expectations about user creation (e.g., hooks, event listeners). Read the current `lib/actions/auth-actions.ts` first.

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

Understand the current signup implementation.

- [ ] **Step 2: Assess Better Auth compatibility**

If `auth.api.signUpEmail()` performs internal operations that must run after user creation (e.g., sending verification emails, running internal hooks), the Prisma-based transaction approach may bypass those. Options:

**Option A (recommended if Better Auth allows):** Prisma transaction for user+account+UserGroup creation, then call `auth.api.signInEmail()` for login.

**Option B (if Better Auth requires its own user creation):** Use `auth.api.signUpEmail()` for user creation, then add UserGroup assignment in a separate transaction. This is NOT fully atomic but may be necessary for Better Auth compatibility.

After reading the file, decide which option to use and update the plan step accordingly.

- [ ] **Step 3: Implement signup (chosen option)**

**Option A example (if Better Auth allows direct Prisma user creation):**

```typescript
import { prisma } from '@/lib/prisma';
import { hashPassword } from 'better-auth/crypto';
import { generateId } from '@better-auth/core/utils/id';
import { auth } from '@/lib/auth';

export async function signup(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { errors: { email: ['User already exists'] } };
  }

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        id: generateId(),
        email,
        name,
        userGroups: {
          create: {
            group: {
              connect: { name: 'Customers' },
            },
          },
        },
      },
    });

    await tx.account.create({
      data: {
        id: generateId(),
        userId: newUser.id,
        accountId: email,
        providerId: 'credential',
        password: await hashPassword(password),
      },
    });

    return newUser;
  });

  // Sign in via Better Auth
  await auth.api.signInEmail({
    body: { email, password },
  });

  return { success: true };
}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 10: 403 Forbidden Page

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

## Task 11: Middleware (Lightweight — Session Check Only)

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

Note: Authenticated users with wrong role reach the page. Server-side `requireAdmin()` / `requireStaff()` in the page then redirects to `/forbidden`.

- [ ] **Step 2: Verify middleware compiles**

Run: `npx tsc --noEmit middleware.ts`
Expected: No errors

---

## Task 12: Verify End-to-End

- [ ] **Step 1: Run migration**

Run: `npx prisma migrate dev --name add_rbac_tables`
Expected: Migration applies successfully

- [ ] **Step 2: Run seed**

Run: `npx prisma db seed`
Expected: Seed completes atomically, all RBAC tables populated

- [ ] **Step 3: Start dev server**

Run: `npm run dev`

- [ ] **Step 4: Test admin login flow**

1. Visit `/auth/admin/login`
2. Login with `ADMIN_EMAIL`/`ADMIN_PASSWORD` credentials
3. Should redirect to `/admin` successfully

- [ ] **Step 5: Test unauthorized access — unauthenticated**

1. Without logging in, visit `/admin`
2. Should redirect to `/auth/admin/login`

- [ ] **Step 6: Test unauthorized access — wrong role**

1. Login as customer at `/auth/login`
2. Visit `/admin` directly
3. Should reach page but `requireAdmin()` redirects to `/forbidden`

- [ ] **Step 7: Verify N+1 fix**

1. As admin, visit a page with multiple permission checks
2. Use DB query logging — should see only 1 permission query per request

- [ ] **Step 8: Verify `<Can>` component works**

1. As admin, UI elements requiring `users.delete` should be visible
2. As customer, same elements should be hidden (fallback rendered)

---

## Spec Coverage Check

| Spec Section | Tasks |
|---------------|-------|
| Database Schema (including UserRole) | Task 1 |
| Permission definitions as typed data | Task 2 |
| Permission Helper (`can()`, `getUserPermissions()`) with cache + deduplication | Task 3 |
| Authorization actions (`requireAuth()`, `requireAdmin()`, `requireStaff()`) | Task 4 |
| Server-side permissions via Context (no client DB calls) | Task 5 |
| Session DTO (lightweight, no permissions) | Task 6 |
| Remove `additionalFields.role` | Task 7 |
| Seed (groups, roles, permissions, admin/staff) — transactional, auto-derive admin/staff.access | Task 8 |
| Customer signup with Prisma transaction | Task 9 |
| 403 Forbidden page | Task 10 |
| Middleware (lightweight — session only, no DB) | Task 11 |

## Out of Scope (Deferred)

- Resource table normalization (keep `resource` as string for simplicity)
- Admin UI for managing permissions
- Ownership checks (RBAC + resource ownership is a separate concern)
- Audit trail (assignedBy, assignedAt on UserRole)
- Temporary/expiresAt roles
