# RBAC: Group → Role → Permission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the simple `role` field on User with a full RBAC system: User → UserGroup → Group → GroupRole → Role → RolePermission → Permission.

**Architecture:** Better Auth + Prisma/MySQL. Permissions checked via `can(userId, 'resource.action')`. Middleware guards `/admin/**` and `/staff/**` routes. Login pages unchanged (same pages, different group membership determines permissions).

**Tech Stack:** Next.js, Better Auth, Prisma/MySQL

---

## File Map

| File | Action |
|------|--------|
| `prisma/schema.prisma` | Modify — add RBAC models, remove `role` field, add `userGroups` relation |
| `lib/auth/permissions.ts` | Create — `can()`, `getUserPermissions()`, `hasPermission()` |
| `lib/dto/user.ts` | Replace — `PermissionString` type, `SessionUserDTO` with permissions |
| `data/user-dto.ts` | Modify — update `getSessionUserDTO()` to return permissions instead of role |
| `prisma/seed.ts` | Modify — seed all RBAC tables, create admin/staff via UserGroup |
| `middleware.ts` | Create — guard `/admin/**` and `/staff/**` with `can()` |
| `lib/auth.ts` | Modify — remove `additionalFields.role` config |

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

  return rolePermissions.map(
    (rp) => `${rp.permission.resource}.${rp.permission.action}` as PermissionString
  );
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
import type { PermissionString } from '@/lib/auth/permissions';
```

- [ ] **Step 2: Remove `BetterAuthUser` type alias and `RoleDTO` import**

Remove:
```typescript
type BetterAuthUser = typeof auth.$Infer.Session.user;
```

And the `RoleDTO` from imports.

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

Also update the imports at the top of `data/user-dto.ts` to include `getUserPermissions` from `@/lib/auth/permissions`.

- [ ] **Step 4: Remove `getAdminUserDTO`, `getStaffUserDTO`, `getCustomerUserDTO`**

These functions checked `role` directly. Remove them. Authorization now uses `can()` instead.

- [ ] **Step 5: Remove unused imports**

Remove `prisma` import and `ProfileStatus` import if only used by removed functions.

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors (may have pre-existing errors unrelated to this task — focus on new errors)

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

- [ ] **Step 1: Read existing seed file to understand current admin/staff creation**

The current seed creates admin/staff with `role: 'admin'` / `role: 'staff'`. Replace with RBAC approach.

- [ ] **Step 2: Add seed for Permissions (at start of main())**

Insert before existing sport type/court seed code:

```typescript
// 0. Seed RBAC — Permissions
const permissionData = [
  // users
  { resource: 'users', action: 'view' },
  { resource: 'users', action: 'create' },
  { resource: 'users', action: 'update' },
  { resource: 'users', action: 'delete' },
  // bookings
  { resource: 'bookings', action: 'view' },
  { resource: 'bookings', action: 'create' },
  { resource: 'bookings', action: 'update' },
  { resource: 'bookings', action: 'delete' },
  // reports
  { resource: 'reports', action: 'view' },
  // settings
  { resource: 'settings', action: 'view' },
  { resource: 'settings', action: 'update' },
  // customers
  { resource: 'customers', action: 'view' },
  // profile
  { resource: 'profile', action: 'view' },
  { resource: 'profile', action: 'update' },
  // access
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

- [ ] **Step 3: Add seed for Roles**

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

- [ ] **Step 4: Add seed for Groups**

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

- [ ] **Step 5: Add seed for GroupRoles (link groups to roles)**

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

- [ ] **Step 6: Add seed for RolePermissions**

Add after GroupRoles seed:

```typescript
// 0e. Seed RBAC — RolePermissions (admin gets all)
const adminPerms = [
  'users.view', 'users.create', 'users.update', 'users.delete',
  'bookings.view', 'bookings.create', 'bookings.update', 'bookings.delete',
  'reports.view',
  'settings.view', 'settings.update',
  'customers.view',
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

// staff permissions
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

- [ ] **Step 7: Update admin user creation to use UserGroup instead of role field**

Find the existing admin user creation block (lines 182-206). Replace with:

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

Remove `role: 'admin'` from the user create data.

- [ ] **Step 8: Update staff user creation to use UserGroup instead of role field**

Find the existing staff user creation block (lines 217-240). Replace with:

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

Remove `role: 'staff'` from the user create data.

- [ ] **Step 9: Update test user creation**

Find the test user creation (lines 164-171). Replace with:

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

- [ ] **Step 10: Run seed to verify it works**

Run: `npx prisma db seed`
Expected: Seed completes without errors, RBAC tables populated

---

## Task 7: Create Middleware

**Files:**
- Create: `middleware.ts` (in project root — same level as `package.json`)

- [ ] **Step 1: Create `middleware.ts`**

```typescript
import { auth } from '@/lib/auth';
import { can } from '@/lib/auth/permissions';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const path = request.nextUrl.pathname;

  if (path.startsWith('/admin')) {
    if (!session || !(await can(session.user.id, 'admin.access'))) {
      return NextResponse.redirect(new URL('/auth/admin/login', request.url));
    }
  }

  if (path.startsWith('/staff')) {
    if (!session || !(await can(session.user.id, 'staff.access'))) {
      return NextResponse.redirect(new URL('/auth/staff/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/staff/:path*'],
};
```

- [ ] **Step 2: Verify middleware is picked up by Next.js**

Run: `npx tsc --noEmit middleware.ts` (if it has type errors, check path aliases)
Expected: No errors related to `@/` imports (Next.js handles this at runtime)

---

## Task 8: Customer Signup — Auto-Assign to Customers Group

**Files:**
- Identify where new customer signups are handled

- [ ] **Step 1: Read `lib/actions/auth-actions.ts`**

The `signUpEmail` call is in `lib/actions/auth-actions.ts`. Read it to find where the user is created and where to inject the UserGroup assignment.

- [ ] **Step 2: Read the signup action**

Find the file and read it to understand the signup flow.

- [ ] **Step 3: After user creation, assign to Customers group**

After `auth.api.signUpEmail()` creates the user, add:

```typescript
// Assign new customer to Customers group
await prisma.userGroup.create({
  data: {
    userId: newUser.id,
    group: { connect: { name: 'Customers' } },
  },
});
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 9: Verify End-to-End

- [ ] **Step 1: Run migration**

Run: `npx prisma migrate dev --name add_rbac_tables`
Expected: Migration applies successfully

- [ ] **Step 2: Run seed**

Run: `npx prisma db seed`
Expected: Seed completes, admin/staff/customer users created with correct permissions

- [ ] **Step 3: Start dev server**

Run: `npm run dev`

- [ ] **Step 4: Test admin login flow**

1. Visit `/auth/admin/login`
2. Login with `ADMIN_EMAIL`/`ADMIN_PASSWORD` credentials
3. Should redirect to `/admin` successfully

- [ ] **Step 5: Test unauthorized access**

1. Login as customer (regular `/auth/login`)
2. Try visiting `/admin`
3. Should redirect to `/auth/admin/login`

- [ ] **Step 6: Verify permission checks in server actions**

Use Playwright or manual test: as admin, can access admin features; as customer, cannot.

---

## Spec Coverage Check

| Spec Section | Tasks |
|---------------|-------|
| Database Schema | Task 1 |
| Permission Helper (`can()`, `getUserPermissions()`) | Task 2 |
| Session DTO with permissions | Tasks 3, 4 |
| Remove `additionalFields.role` | Task 5 |
| Login routes (unchanged structure) | Already exists |
| Middleware protection | Task 7 |
| Server action authorization | Task 8 (signup), design doc for others |
| Seed (groups, roles, permissions, admin/staff) | Task 6 |
| Customer signup auto-assign | Task 8 |
