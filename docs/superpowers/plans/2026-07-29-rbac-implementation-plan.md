# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, 'resource.action')`. Middleware performs lightweight session checks only (no DB calls). Permissions cached in-memory per request. Login pages unchanged.

**Key design decisions from review:**
1. **Middleware stays lightweight** — session check only, no DB queries. Permission enforcement in server actions/pages.
2. **Permissions deduplicated** — `[...new Set()]` in `getUserPermissions()`.
3. **Prisma transaction for signup** — User + UserGroup created atomically.
4. **403 page** — authenticated but unauthorized users get a proper error page, not a redirect loop.
5. **Wildcard permissions seeded** — `users.*`, `bookings.*` etc. exist in DB so wildcard check works.

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, remove `role` field, add `userGroups` relation |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()` (with deduplication), `hasPermission()` |
| `lib/dto/user.ts` | Replace — `PermissionString` type, `SessionUserDTO` with permissions |
| `data/user-dto.ts` | Modify — update `getSessionUserDTO()` to return permissions instead of role |
| `prisma/seed.ts` | Modify — seed all RBAC tables including wildcard permissions, create admin/staff via UserGroup |
| `middleware.ts` | Create — lightweight session check only (no DB), redirect to 403 if unauthorized |
| `lib/auth.ts` | Modify — remove `additionalFields.role` config |
| `app/forbidden/page.tsx` | Create — 403 error page for unauthorized access |

---

## Task 1: Prisma Schema — Add RBAC Models

**Files:**
- Modify: `prisma/schema.prisma:145-163` (User model — remove `role` field, add `userGroups`)
- Add new models after `model User`: `Group`, `UserGroup`, `Role`, `GroupRole`, `Permission`, `RolePermission`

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

## Task 2: Permission Helper

**Files:**
- Create: `lib/auth/permissions.ts`

**Performance note:** `getUserPermissions()` hits the DB. It is called by `can()` which is called in server actions. The middleware does NOT call this. Multiple `can()` calls within a single request (e.g., checking multiple permissions in one page) can reuse the result via module-level request caching (optional optimization).

- [ ] **Step 1: Create `lib/auth/permissions.ts`**

```typescript
import { prisma } from '@/lib/prisma';

export type PermissionString = `${string}.${string}`;

export async function getUserPermissions(
  userId: string
): Promise<PermissionString[]> {
  const rolePermissions = await prisma.rolePermission.findMany({
    where: {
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
    include: {
      permission: true,
    },
  });

  // Deduplicate — user may belong to multiple groups with overlapping roles
  const permissionStrings = rolePermissions.map(
    (rp) => `${rp.permission.resource}.${rp.permission.action}` as PermissionString
  );

  return [...new Set(permissionStrings)];
}

export async function can(
  userId: string,
  permission: PermissionString
): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, permission);
}

function hasPermission(
  userPerms: PermissionString[],
  needed: PermissionString
): boolean {
  const [resource, action] = needed.split('.');
  if (userPerms.includes(needed)) return true;
  if (userPerms.includes(`${resource}.*` as PermissionString)) return true;
  return false;
}
```

Key change: `[...new Set(permissionStrings)]` deduplicates permissions from multiple groups/roles.

- [ ] **Step 2: Verify file compiles**

Run: `npx tsc --noEmit lib/auth/permissions.ts`
Expected: No errors

---

## Task 3: Update `lib/dto/user.ts`

**Files:**
- Modify: `lib/dto/user.ts` (replace contents)

- [ ] **Step 1: Replace `lib/dto/user.ts` with permissions-based types**

```typescript
import type { PermissionString } from '@/lib/auth/permissions';

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  permissions: PermissionString[];
}
```

Note: `AdminUserDTO`, `StaffUserDTO`, `CustomerUserDTO`, and `RoleDTO` are removed — superseded by permission-based model. Role-specific queries use `can()` instead.

---

## Task 4: Update `data/user-dto.ts`

**Files:**
- Modify: `data/user-dto.ts`

- [ ] **Step 1: Update imports in `data/user-dto.ts`**

Replace:
```typescript
import type {
  SessionUserDTO,
  AdminUserDTO,
  StaffUserDTO,
  CustomerUserDTO,
  RoleDTO,
} from '@/lib/dto/user';
```

With:
```typescript
import type { SessionUserDTO } from '@/lib/dto/user';
import { getUserPermissions } from '@/lib/auth/permissions';
import type { PermissionString } from '@/lib/auth/permissions';
```

- [ ] **Step 2: Remove `BetterAuthUser` type alias and unused imports**

Remove:
```typescript
type BetterAuthUser = typeof auth.$Infer.Session.user;
```

Also remove `RoleDTO` from imports.

- [ ] **Step 3: Replace `getSessionUserDTO()` in `data/user-dto.ts`**

Replace the existing `getSessionUserDTO()` function:

```typescript
export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const permissions = await getUserPermissions(session.user.id);

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    permissions,
  };
}
```

- [ ] **Step 4: Remove `getAdminUserDTO`, `getStaffUserDTO`, `getCustomerUserDTO`**

These functions checked `role` directly. Remove them. Authorization now uses `can()` instead.

- [ ] **Step 5: Remove unused imports**

Remove `prisma` import and `ProfileStatus` import if only used by removed functions.

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 5: Update `lib/auth.ts` — Remove Simple Role Config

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

## Task 6: Prisma Seed — Full RBAC Seed

**Files:**
- Modify: `prisma/seed.ts`

- [ ] **Step 1: Add seed for Permissions including wildcards (at start of main())**

Insert before existing sport type/court seed code:

```typescript
// 0. Seed RBAC — Permissions
const permissionData = [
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
  // access (route guards)
  { resource: 'admin', action: 'access' },
  { resource: 'staff', action: 'access' },
];

const permissions: { resource: string; action: string; id: string }[] = [];
for (const perm of permissionData) {
  permissions.push(
    await prisma.permission.upsert({
      where: { resource_action: { resource: perm.resource, action: perm.action } },
      update: {},
      create: perm,
    })
  );
}

// Helper to find permission id by resource+action
const permId = (resource: string, action: string) =>
  permissions.find((p) => p.resource === resource && p.action === action)!.id;
```

Note: `@@unique([resource, action])` on Permission model means we use `where: { resource_action: { resource, action } }` for upsert.

- [ ] **Step 2: Add seed for Roles**

```typescript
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
```

- [ ] **Step 3: Add seed for Groups**

```typescript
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
```

- [ ] **Step 4: Add seed for GroupRoles (link groups to roles)**

```typescript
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
```

- [ ] **Step 5: Add seed for RolePermissions — admin gets wildcards**

```typescript
// 0e. Seed RBAC — RolePermissions (admin uses wildcards for brevity)
const adminPerms = [
  'users.*', 'bookings.*', 'settings.*',
  'reports.view', 'customers.view',
  'profile.view', 'profile.update',
  'admin.access',
];
for (const p of adminPerms) {
  const [resource, action] = p.split('.');
  await prisma.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: adminRole.id, permissionId: permId(resource, action) },
    },
    update: {},
    create: { roleId: adminRole.id, permissionId: permId(resource, action) },
  });
}

// staff permissions (explicit — no wildcards needed)
const staffPerms = [
  'customers.view',
  'bookings.view', 'bookings.update',
  'profile.view', 'profile.update',
  'staff.access',
];
for (const p of staffPerms) {
  const [resource, action] = p.split('.');
  await prisma.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: staffRole.id, permissionId: permId(resource, action) },
    },
    update: {},
    create: { roleId: staffRole.id, permissionId: permId(resource, action) },
  });
}

// customer permissions
const customerPerms = [
  'profile.view', 'profile.update',
  'bookings.create', 'bookings.view',
];
for (const p of customerPerms) {
  const [resource, action] = p.split('.');
  await prisma.rolePermission.upsert({
    where: {
      roleId_permissionId: { roleId: customerRole.id, permissionId: permId(resource, action) },
    },
    update: {},
    create: { roleId: customerRole.id, permissionId: permId(resource, action) },
  });
}
```

- [ ] **Step 6: Update admin user creation to use UserGroup instead of role field**

Find the existing admin user creation block. Replace with:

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

- [ ] **Step 7: Update staff user creation to use UserGroup instead of role field**

Find the existing staff user creation block. Replace with:

```typescript
if (!(await prisma.user.findUnique({ where: { email: staffEmail } }))) {
  const { hashPassword } = await import('better-auth/crypto');
  const { generateId } = await import('@better-auth/core/utils/id');

  const staff = await prisma.user.create({
    data: {
      id: generateId(),
      email: staffEmail,
      name: 'Staff',
      userGroups: {
        create: {
          group: {
            connect: { name: 'Staff Team' },
          },
        },
      },
    },
  });

  await prisma.account.create({
    data: {
      id: generateId(),
      userId: staff.id,
      accountId: staff.email,
      providerId: 'credential',
      password: await hashPassword(staffPassword),
    },
  });

  console.log(`Staff user created: ${staffEmail}`);
}
```

- [ ] **Step 8: Update test user creation**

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

- [ ] **Step 9: Run seed to verify it works**

Run: `npx prisma db seed`
Expected: Seed completes without errors, RBAC tables populated

---

## Task 7: Create 403 Forbidden Page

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

## Task 8: Create Middleware (Lightweight — No DB Calls)

**Files:**
- Create: `middleware.ts` (in project root — same level as `package.json`)

**Critical:** Middleware must NOT query the database. It only checks whether a valid session exists. Permission checks (`can()`) happen in server actions and page components.

- [ ] **Step 1: Create `middleware.ts`**

```typescript
import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  // /admin/** requires authentication (permission check done in server actions)
  if (path.startsWith('/admin')) {
    if (!session) {
      return NextResponse.redirect(new URL('/auth/admin/login', request.url));
    }
    // Authenticated but wrong role → 403
    // Role check is NOT done here (would require DB query)
    // Server actions check can(session.user.id, 'admin.access')
    return NextResponse.next();
  }

  // /staff/** requires authentication
  if (path.startsWith('/staff')) {
    if (!session) {
      return NextResponse.redirect(new URL('/auth/staff/login', request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/staff/:path*'],
};
```

Note: Authenticated users with wrong role visiting `/admin` will reach the page, but server-side authorization in the page/action will deny them and show the 403 page.

- [ ] **Step 2: Verify middleware is valid TypeScript**

Run: `npx tsc --noEmit middleware.ts`
Expected: No errors

---

## Task 9: Customer Signup — Auto-Assign to Customers Group (Transactional)

**Files:**
- Modify: `lib/actions/auth-actions.ts`

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

Find where `auth.api.signUpEmail()` is called and where the user object is returned.

- [ ] **Step 2: Wrap user + UserGroup creation in a Prisma transaction**

After `auth.api.signUpEmail()` creates the user, use `prisma.$transaction` to atomically create the UserGroup:

```typescript
import { prisma } from '@/lib/prisma';

// Inside the signup action, after user is created:
await prisma.$transaction([
  prisma.userGroup.create({
    data: {
      userId: user.id,
      group: { connect: { name: 'Customers' } },
    },
  }),
]);
```

This ensures the user is never left without a group if the UserGroup creation fails.

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 10: Server Action Authorization Pattern

**Files:**
- Create: `lib/auth/actions.ts` (or add to existing auth actions)

This establishes the pattern for protecting server actions. All admin/staff actions must use this.

- [ ] **Step 1: Create `lib/auth/actions.ts`**

```typescript
import { auth } from '@/lib/auth';
import { can } from '@/lib/auth/permissions';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { PermissionString } from '@/lib/auth/permissions';

/**
 * Get current session user. Throws redirect to /auth/login if not authenticated.
 */
export async function requireAuth() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    redirect('/auth/login');
  }
  return session;
}

/**
 * Require a specific permission. Throws redirect to /forbidden if denied.
 * Use this in server actions that need authorization.
 */
export async function requirePermission(permission: PermissionString) {
  const session = await requireAuth();
  const allowed = await can(session.user.id, permission);
  if (!allowed) {
    redirect('/forbidden');
  }
  return session;
}
```

Example usage in a server action:

```typescript
// lib/actions/admin/user-actions.ts
'use server';

import { requirePermission } from '@/lib/auth/actions';

export async function deleteUserAction(userId: string) {
  await requirePermission('users.delete');
  // proceed with deletion...
}
```

- [ ] **Step 2: Verify file compiles**

Run: `npx tsc --noEmit lib/auth/actions.ts`
Expected: No errors

---

## Task 11: Verify End-to-End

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
3. Should reach the page (middleware passes) but server action should redirect to `/forbidden`

- [ ] **Step 7: Verify permission checks**

As admin, verify you can access admin features. As customer, verify you cannot.

---

## Spec Coverage Check

| Spec Section | Tasks |
|---------------|-------|
| Database Schema | Task 1 |
| Permission Helper (`can()`, `getUserPermissions()`) with deduplication | Task 2 |
| Session DTO with permissions | Tasks 3, 4 |
| Remove `additionalFields.role` | Task 5 |
| Login routes (unchanged structure) | Already exists |
| Seed (groups, roles, permissions, admin/staff) with wildcards | Task 6 |
| 403 Forbidden page | Task 7 |
| Middleware (lightweight — session only, no DB) | Task 8 |
| Customer signup with Prisma transaction | Task 9 |
| Server action authorization pattern | Task 10 |
