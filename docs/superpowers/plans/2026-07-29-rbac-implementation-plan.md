# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission, with optional direct UserRole assignments.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, permission)` with request-scoped caching. Middleware performs lightweight session checks only (no DB calls). Login pages unchanged.

**Key design decisions from review:**
1. **Middleware stays lightweight** — session check only, no DB queries. Permission enforcement in server actions/pages.
2. **Permissions deduplicated and request-cached** — `cache()` from React avoids N+1 queries per request.
3. **Session DTO is lightweight** — does NOT load permissions. Permissions are fetched separately when needed.
4. **Signup uses Prisma transaction** — create user via Prisma directly (not `auth.api.signUpEmail()`), then create account + UserGroup in same transaction.
5. **403 page** — authenticated but unauthorized users get a proper error page, not a redirect loop.
6. **Wildcard permissions seeded** — `users.*`, `bookings.*` etc. exist in DB.
7. **`UserRole` model** — direct user→role assignment alongside group-based assignment.
8. **`requireAdmin()`/`requireStaff()` wrappers** — reduce forgotten permission checks.
9. **`usePermission()` hook + `<Can>` component** — for UI-level permission hiding.

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL, React's `cache()`

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, remove `role` field, add `userGroups` relation and `UserRole` model |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()` (deduplicated, cached), `hasPermission()` |
| `lib/auth/actions.ts` | Create — `requireAuth()`, `requirePermission()`, `requireAdmin()`, `requireStaff()` |
| `lib/auth/hooks.ts` | Create — `usePermission()` hook, `<Can>` component |
| `lib/dto/user.ts` | Replace — lightweight `SessionUserDTO` without permissions |
| `data/user-dto.ts` | Modify — update `getSessionUserDTO()` (lightweight, no DB permission query) |
| `prisma/seed.ts` | Modify — seed all RBAC tables including wildcards |
| `middleware.ts` | Create — lightweight session check only (no DB) |
| `lib/auth.ts` | Modify — remove `additionalFields.role` config |
| `app/forbidden/page.tsx` | Create — 403 error page |
| `lib/auth/permissions-seed.ts` | Create — permission definitions as data (not hardcoded in seed.ts) |

---

## Task 1: Prisma Schema — Add RBAC Models

**Files:**
- Modify: `prisma/schema.prisma:145-163` (User model — remove `role` field, add `userGroups`, add `userRoles`)
- Add new models after `model User`: `Group`, `UserGroup`, `Role`, `GroupRole`, `UserRole`, `Permission`, `RolePermission`

- [ ] **Step 1: Remove `role` field from User model**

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

Remove the line: `role String? @db.Text` (line 159)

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

Key change: `UserRole` model allows direct user→role assignment, in addition to group-based assignment.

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

Separates permission definitions from seed logic.

- [ ] **Step 1: Create `lib/auth/permissions-seed.ts`**

```typescript
/**
 * All permissions used by the application.
 * Used by seed.ts to populate the Permission table.
 * Adding a new permission = add an entry here.
 */
export const PERMISSIONS = [
  // users
  { resource: 'users', action: 'view' },
  { resource: 'users', action: 'create' },
  { resource: 'users', action: 'update' },
  { resource: 'users', action: 'delete' },
  { resource: 'users', action: '*' },
  // bookings
  { resource: 'bookings', action: 'view' },
  { resource: 'bookings', action: 'create' },
  { resource: 'bookings', action: 'update' },
  { resource: 'bookings', action: 'delete' },
  { resource: 'bookings', action: '*' },
  // reports
  { resource: 'reports', action: 'view' },
  // settings
  { resource: 'settings', action: 'view' },
  { resource: 'settings', action: 'update' },
  { resource: 'settings', action: '*' },
  // customers
  { resource: 'customers', action: 'view' },
  // profile
  { resource: 'profile', action: 'view' },
  { resource: 'profile', action: 'update' },
  // access (route guards)
  { resource: 'admin', action: 'access' },
  { resource: 'staff', action: 'access' },
] as const;

export type PermissionDefinition = (typeof PERMISSIONS)[number];
export type PermissionString = `${PermissionDefinition['resource']}.${PermissionDefinition['action']}`;

export const ROLE_PERMISSIONS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access',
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

## Task 3: Permission Helper (with Request Cache + Deduplication)

**Files:**
- Create: `lib/auth/permissions.ts`

**Performance note:** Uses React's `cache()` so that multiple `can()` calls for the same user within a single request = only ONE database query.

- [ ] **Step 1: Create `lib/auth/permissions.ts`**

```typescript
import { prisma } from '@/lib/prisma';
import { cache } from 'react';
import type { PermissionString } from './permissions-seed';

type PermissionStringType = PermissionString;

/**
 * Get all permissions for a user (cached per request).
 * Uses React cache() so multiple calls within the same request = 1 DB query.
 * Deduplicates via Set() in case user has multiple groups/roles with overlapping perms.
 */
export const getUserPermissions = cache(async (userId: string): Promise<PermissionStringType[]> => {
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
    (rp) => `${rp.permission.resource}.${rp.permission.action}` as PermissionStringType
  );

  return [...new Set(permissionStrings)];
});

/**
 * Check if a user has a specific permission.
 * Use this in server actions and page components.
 */
export async function can(userId: string, permission: PermissionStringType): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, permission);
}

function hasPermission(userPerms: PermissionStringType[], needed: PermissionStringType): boolean {
  const [resource, action] = needed.split('.') as [string, string];
  if (userPerms.includes(needed)) return true;
  if (userPerms.includes(`${resource}.*` as PermissionStringType)) return true;
  return false;
}
```

Key changes:
- `cache()` from React — multiple `can()` calls per request = 1 DB query
- `Set()` deduplication — handles multiple groups/roles with overlapping perms
- Both group-based AND direct `UserRole` assignments are queried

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

export async function deleteUserAction(userId: string) {
  await requirePermission('users.delete' as PermissionString);
  // proceed...
}
```

- [ ] **Step 2: Verify file compiles**

Run: `npx tsc --noEmit lib/auth/actions.ts`
Expected: No errors

---

## Task 5: UI Authorization — Hook + Component

**Files:**
- Create: `lib/auth/hooks.ts`

- [ ] **Step 1: Create `lib/auth/hooks.ts`**

```typescript
'use client';

import { useSession } from 'next-auth/react';
import { getUserPermissions, can } from '@/lib/auth/permissions';
import { useCallback } from 'react';
import type { PermissionString } from './permissions-seed';

/**
 * Hook to check permissions on the client side.
 * Falls back to false if session is not available.
 * NOTE: This is for UI hiding only. Always enforce permissions server-side.
 */
export function usePermission() {
  const { data: session } = useSession();

  return useCallback(
    async (permission: PermissionString): Promise<boolean> => {
      if (!session?.user?.id) return false;
      // Note: calling can() here hits the DB.
      // For UI-level checks that fire frequently, consider passing permissions
      // as a session extra field instead (future optimization).
      return can(session.user.id, permission);
    },
    [session]
  );
}
```

- [ ] **Step 2: Create `Can` component in `lib/auth/hooks.ts` (add to same file)**

```tsx
'use client';

import { usePermission } from './hooks';
import type { PermissionString } from './permissions-seed';

interface CanProps {
  permission: PermissionString;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Conditional rendering based on permission.
 * NOTE: This is for UI hiding only. Always enforce permissions server-side.
 *
 * @example
 * <Can permission="users.delete" fallback={<DisabledButton>Delete</DisabledButton>}>
 *   <DeleteButton onClick={handleDelete} />
 * </Can>
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  const check = usePermission();
  const allowed = check(permission);

  if (allowed) return <>{children}</>;
  return <>{fallback}</>;
}
```

Note: `usePermission` returns a callback that calls `can()` on each invocation. For frequent UI checks, a future optimization would pass permissions as a session extra field.

---

## Task 6: Lightweight Session DTO (No DB Query)

**Files:**
- Modify: `lib/dto/user.ts` and `data/user-dto.ts`

**Key change:** `SessionUserDTO` does NOT include permissions. Loading permissions in the DTO means every time you call `getSessionUserDTO()` you hit the DB. Instead, components/actions that need permissions call `getUserPermissions()` or `can()` directly.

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

Replace the existing `getSessionUserDTO()` function:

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

No more `getUserPermissions()` call here. No DB query for permissions.

- [ ] **Step 3: Remove unused DTO functions**

Remove `getAdminUserDTO`, `getStaffUserDTO`, `getCustomerUserDTO` from `data/user-dto.ts`. Authorization now uses `can()`.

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

## Task 8: Prisma Seed — Full RBAC Seed

**Files:**
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Import permission definitions**

At the top of `prisma/seed.ts`, add:

```typescript
import { PERMISSIONS, ROLE_PERMISSIONS } from '../lib/auth/permissions-seed';
```

- [ ] **Step 2: Add RBAC seed before existing sport type/court seed**

```typescript
// 0. Seed RBAC — Permissions
const permissions: { resource: string; action: string; id: string }[] = [];
for (const perm of PERMISSIONS) {
  permissions.push(
    await prisma.permission.upsert({
      where: { resource_action: { resource: perm.resource, action: perm.action } },
      update: {},
      create: { resource: perm.resource, action: perm.action },
    })
  );
}

// Helper to find permission id by resource+action
const permId = (resource: string, action: string) =>
  permissions.find((p) => p.resource === resource && p.action === action)!.id;

// 0b. Seed RBAC — Roles
const adminRole = await prisma.role.upsert({
  where: { name: 'admin' },
  update: {},
  create: { name: 'admin' },
});

const staffRole = await prisma.role.upsert({
  where: { name: 'staff' },
  update: {},
  create: { name: 'staff' },
});

const customerRole = await prisma.role.upsert({
  where: { name: 'customer' },
  update: {},
  create: { name: 'customer' },
});

// 0c. Seed RBAC — Groups
const adminGroup = await prisma.group.upsert({
  where: { name: 'Administrators' },
  update: {},
  create: { name: 'Administrators', description: 'Admin users' },
});

const staffGroup = await prisma.group.upsert({
  where: { name: 'Staff Team' },
  update: {},
  create: { name: 'Staff Team', description: 'Staff users' },
});

const customerGroup = await prisma.group.upsert({
  where: { name: 'Customers' },
  update: {},
  create: { name: 'Customers', description: 'Customer users' },
});

// 0d. Seed RBAC — GroupRoles
await prisma.groupRole.upsert({
  where: { groupId_roleId: { groupId: adminGroup.id, roleId: adminRole.id } },
  update: {},
  create: { groupId: adminGroup.id, roleId: adminRole.id },
});

await prisma.groupRole.upsert({
  where: { groupId_roleId: { groupId: staffGroup.id, roleId: staffRole.id } },
  update: {},
  create: { groupId: staffGroup.id, roleId: staffRole.id },
});

await prisma.groupRole.upsert({
  where: { groupId_roleId: { groupId: customerGroup.id, roleId: customerRole.id } },
  update: {},
  create: { groupId: customerGroup.id, roleId: customerRole.id },
});

// 0e. Seed RBAC — RolePermissions
async function seedRolePermissions(roleKey: keyof typeof ROLE_PERMISSIONS, roleId: string) {
  const perms = ROLE_PERMISSIONS[roleKey];
  for (const p of perms) {
    const [resource, action] = p.split('.');
    await prisma.rolePermission.upsert({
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
```

- [ ] **Step 3: Update admin user creation to use UserGroup**

```typescript
if (!(await prisma.user.findUnique({ where: { email: adminEmail } }))) {
  const { hashPassword } = await import('better-auth/crypto');
  const { generateId } = await import('@better-auth/core/utils/id');

  const admin = await prisma.user.create({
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

  await prisma.account.create({
    data: {
      id: generateId(),
      userId: admin.id,
      accountId: admin.email,
      providerId: 'credential',
      password: await hashPassword(adminPassword),
    },
  });

  console.log(`Admin user created: ${adminEmail}`);
}
```

- [ ] **Step 4: Update staff user creation to use UserGroup**

Same pattern as admin — remove `role: 'staff'` field, add `userGroups` relation.

- [ ] **Step 5: Update test user creation**

```typescript
const testUser = await prisma.user.create({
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
```

- [ ] **Step 6: Run seed to verify it works**

Run: `npx prisma db seed`
Expected: Seed completes without errors, RBAC tables populated

---

## Task 9: Customer Signup — Transactional (Create User + UserGroup)

**Files:**
- Modify: `lib/actions/auth-actions.ts`

**Critical fix:** `auth.api.signUpEmail()` happens outside a transaction. To ensure atomicity, we create the user via Prisma directly (not via Better Auth's signUpEmail), then create the account and UserGroup in the same transaction.

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

Find the `signUpEmail` call and understand its return value.

- [ ] **Step 2: Replace signup with Prisma-based transaction**

The signup flow needs to:
1. Validate input (use existing Zod schema)
2. Check for existing user
3. In a `prisma.$transaction()`:
   - Create user via Prisma (not `auth.api.signUpEmail()`)
   - Create account with hashed password
   - Create UserGroup linking to Customers group

Better Auth's `auth.api.signInEmail()` can still be used for login, but user creation must be Prisma-side for transaction support.

```typescript
import { prisma } from '@/lib/prisma';
import { hashPassword } from 'better-auth/crypto';
import { generateId } from '@better-auth/core/utils/id';
import { auth } from '@/lib/auth';

export async function signup(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string;

  // Validate
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { errors: { email: ['User already exists'] } };
  }

  // Create user + account + UserGroup in a single transaction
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

  // Sign in the user via Better Auth
  await auth.api.signInEmail({
    body: { email, password },
  });

  return { success: true };
}
```

This is atomic — if UserGroup creation fails, the entire transaction rolls back.

- [ ] **Step 3: Verify TypeScript compiles**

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
      // Not logged in → redirect to appropriate login page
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

- [ ] **Step 2: Verify middleware is valid TypeScript**

Run: `npx tsc --noEmit middleware.ts`
Expected: No errors

---

## Task 12: Verify End-to-End

- [ ] **Step 1: Run migration**

Run: `npx prisma migrate dev --name add_rbac_tables`
Expected: Migration applies successfully

- [ ] **Step 2: Run seed**

Run: `npx prisma db seed`
Expected: Seed completes, RBAC tables populated including wildcard permissions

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

- [ ] **Step 7: Test N+1 fix**

1. As admin, visit a page with multiple permission checks
2. Use database query logging — should see only 1 permission query per request (not N queries)

---

## Spec Coverage Check

| Spec Section | Tasks |
|---------------|-------|
| Database Schema (including UserRole) | Task 1 |
| Permission Helper (`can()`, `getUserPermissions()`) with cache + deduplication | Task 3 |
| Permission definitions as data (`permissions-seed.ts`) | Task 2 |
| Authorization actions (`requireAuth()`, `requireAdmin()`, `requireStaff()`) | Task 4 |
| UI hooks + `<Can>` component | Task 5 |
| Session DTO (lightweight, no permissions) | Task 6 |
| Remove `additionalFields.role` | Task 7 |
| Seed (groups, roles, permissions, admin/staff) with wildcards | Task 8 |
| Customer signup with Prisma transaction | Task 9 |
| 403 Forbidden page | Task 10 |
| Middleware (lightweight — session only, no DB) | Task 11 |

## Out of Scope (Deferred)

- Resource table normalization (keep `resource` as string for simplicity)
- Admin UI for managing permissions
- Ownership checks (RBAC + resource ownership is a separate concern)
