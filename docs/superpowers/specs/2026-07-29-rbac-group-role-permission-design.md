# RBAC: Group → Role → Permission — Design Spec

**Date:** 2026-07-29
**Status:** Draft
**Supersedes:** `2026-07-29-admin-customer-user-type-design.md` (simple role system)

---

## Overview

Replace the simple `role` field on User with a complete RBAC (Role-Based Access Control) system: **User → UserGroup → Group → GroupRole → Role → RolePermission → Permission**.

Auth stack: Better Auth + Prisma/MySQL. RBAC integrates with the existing User model.

---

## 1. Database Schema

### 1.1 Prisma Models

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

### 1.2 Permission Naming Convention

Format: `resource.action`

- `users.view`, `users.create`, `users.update`, `users.delete`
- `bookings.view`, `bookings.create`, `bookings.update`, `bookings.delete`
- `reports.view`
- `settings.view`, `settings.update`
- `customers.view`
- `profile.view`, `profile.update`
- `admin.access`, `staff.access` — synthetic permissions for route access

Wildcard: `resource.*` covers all actions for that resource.

---

## 2. Default Data

### 2.1 Groups

| name | description |
|------|-------------|
| Administrators | Admin users |
| Staff Team | Staff users |
| Customers | Customer users |

### 2.2 Roles

| name |
|------|
| admin |
| staff |
| customer |

### 2.3 Permissions

| resource | action |
|----------|--------|
| users | view, create, update, delete |
| bookings | view, create, update, delete |
| reports | view |
| settings | view, update |
| customers | view |
| profile | view, update |
| admin | access |
| staff | access |

### 2.4 Group → Role Mapping

| group | role |
|-------|------|
| Administrators | admin |
| Staff Team | staff |
| Customers | customer |

### 2.5 Role → Permission Mapping

**admin:**
- `users.*` (view, create, update, delete)
- `bookings.*`
- `reports.view`
- `settings.*`
- `customers.view`
- `profile.view`, `profile.update`
- `admin.access`

**staff:**
- `customers.view`
- `bookings.view`, `bookings.update`
- `profile.view`, `profile.update`
- `staff.access`

**customer:**
- `profile.view`, `profile.update`
- `bookings.create`, `bookings.view`

---

## 3. Auth + Session Integration

### 3.1 Permission Helper

File: `lib/auth/permissions.ts`

```typescript
type PermissionString = `${string}.${string}`;

export async function getUserPermissions(userId: string): Promise<PermissionString[]> {
  const permissions = await prisma.rolePermission.findMany({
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
    include: { permission: true },
  });

  return permissions.map(p => `${p.permission.resource}.${p.permission.action}` as PermissionString);
}

export async function can(userId: string, permission: PermissionString): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, permission);
}

function hasPermission(userPerms: PermissionString[], needed: PermissionString): boolean {
  const [resource, action] = needed.split('.');
  if (userPerms.includes(needed)) return true;
  if (userPerms.includes(`${resource}.*`)) return true;
  return false;
}
```

### 3.2 Session User DTO

File: `data/user-dto.ts`

```typescript
import 'server-only';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { getUserPermissions } from '@/lib/auth/permissions';
import type { PermissionString } from '@/lib/auth/permissions';

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  permissions: PermissionString[];
}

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

---

## 4. Login Routes

### 4.1 Routes

| Route | Auth Type | Redirect on success |
|-------|-----------|-------------------|
| `/auth/login` | Customer | `/` |
| `/auth/admin/login` | Admin | `/admin` |
| `/auth/staff/login` | Staff | `/staff` |

Login pages remain structurally the same as current design. The session returned after login links the user to their group, which determines their permissions.

---

## 5. Middleware Protection

File: `middleware.ts`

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

---

## 6. Server Action Authorization

Middleware protects page navigation. Server actions and API routes must also verify permissions.

```typescript
import { can } from '@/lib/auth/permissions';

export async function deleteUserAction(userId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: 'Unauthorized' };

  if (!(await can(session.user.id, 'users.delete'))) {
    return { error: 'Forbidden' };
  }

  // proceed
}
```

---

## 7. Seed

File: `prisma/seed.ts`

Seed order: Permissions → Roles → Groups → GroupRoles → Admin/Staff users.

Admin and staff users are NOT created via signup — only via seed. Customer accounts are created via `/auth/signup`.

### 7.1 Admin Seed

```typescript
import { hashPassword } from 'better-auth/crypto';
import { prisma } from '@/lib/prisma';
import { generateId } from '@better-auth/core/utils/id';

const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD env vars are required');
}

const admin = await prisma.user.create({
  data: {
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
```

### 7.2 Staff Seed

Similar pattern — connects to "Staff Team" group.

---

## 8. New User Signup (Customer)

When a customer signs up via `auth.api.signUpEmail()`:
1. User record created by Better Auth
2. Application code assigns user to "Customers" group:
   ```typescript
   await prisma.userGroup.create({
     data: {
       userId: newUser.id,
       group: { connect: { name: 'Customers' } },
     },
   });
   ```
3. Customer automatically gets "customer" role permissions via group chain

---

## 9. Files to Create/Change

### New files

| File | Purpose |
|------|---------|
| `lib/auth/permissions.ts` | `can()`, `getUserPermissions()`, `hasPermission()` |
| `data/user-dto.ts` | `SessionUserDTO`, `getSessionUserDTO()` |

### Modify files

| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add Group, UserGroup, Role, GroupRole, Permission, RolePermission models |
| `prisma/seed.ts` | Seed all RBAC tables + admin/staff users |
| `middleware.ts` | Update to use `can()` permission check instead of role field |

### Remove

- Simple `role` field config in `lib/auth.ts` (no longer needed — replaced by RBAC)

---

## 10. Out of Scope

- UI for managing groups/roles/permissions (deferred)
- Permission assignment during user signup beyond default group (deferred)
- Better-auth Admin plugin evaluation
