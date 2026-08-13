# Admin, Staff, and Customer User Roles — Design Spec

**Date:** 2026-07-29
**Status:** Draft

---

## Overview

Add role-based authorization (admin/staff/customer) to the auth system using better-auth + Prisma/MySQL. Admin and staff accounts created via seed only. Customers signup via the existing flow.

**Architecture:** One authentication system (Better Auth), one session, one user table. Separate login pages for each role — same auth, different authorization via `role` field.

---

## 1. Database Migration

Use better-auth's `additionalFields` to add `role` to the user table.

**`lib/auth.ts` — auth config:**
```typescript
user: {
  additionalFields: {
    role: {
      type: ["admin", "staff", "customer"],
      required: false,
      defaultValue: "customer",
      input: false, // server-only — set by seed only
    },
  },
},
```

Run `npx auth migrate` to apply the schema change. The CLI auto-adds the column to the user table.

| Column | Type | Default |
|--------|------|---------|
| role | enum('admin', 'staff', 'customer') | 'customer' |

- New customer signups automatically get `role = 'customer'`
- Seed admin sets `role = 'admin'`
- Seed staff sets `role = 'staff'`

---

## 2. Auth Routes

| Route | Auth Type | Description |
|-------|-----------|-------------|
| `/auth/login` | Customer | Existing login (no changes) |
| `/auth/signup` | Customer | Existing signup — auto sets `role = 'customer'` |
| `/auth/admin/login` | Admin | **NEW** — Admin-only login page |
| `/auth/staff/login` | Staff | **NEW** — Staff-only login page |

### 2.1 Admin Login Page

New file: `app/(public)/auth/admin/login/page.tsx`

Simple login form that:
- Calls existing `login()` server action
- Redirects to `/admin` on success
- Shows error on failure

### 2.2 Admin Login Form

New file: `app/(public)/auth/admin/login/_components/admin-login-form.tsx`

Mirror of existing `login-form.tsx` but:
- Default values cleared (no pre-filled credentials)
- Redirects to `/admin` on success instead of `/`

### 2.3 Staff Login Page

New file: `app/(public)/auth/staff/login/page.tsx`

Simple login form that:
- Calls existing `login()` server action
- Redirects to `/staff` on success
- Shows error on failure

### 2.4 Staff Login Form

New file: `app/(public)/auth/staff/login/_components/staff-login-form.tsx`

Mirror of admin login form but:
- Redirects to `/staff` on success instead of `/admin`

---

## 3. Session Extension

Better-auth's `additionalFields` exposes `role` through the authenticated user/session returned by its APIs. After running `npx auth migrate` and regenerating types, verify that `session.user.role` is available in both server and client helpers.

---

## 3.1 DTO Layer

File: `lib/dto/user.ts` (new)

```typescript
export type RoleDTO = 'admin' | 'staff' | 'customer';

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface StaffUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}

export interface CustomerUserDTO {
  id: string;
  email: string;
  name: string;
  role: RoleDTO;
  createdAt: string;
}
```

---

## 3.2 DAL Layer

File: `data/user-dto.ts` (new)

```typescript
import 'server-only';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import type { SessionUserDTO, AdminUserDTO, StaffUserDTO, CustomerUserDTO, RoleDTO } from '@/lib/dto/user';

/**
 * Type representing the user object from better-auth session.
 * role is included via additionalFields config.
 */
type BetterAuthUser = typeof auth.$Infer.Session.User;

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const user = session.user as BetterAuthUser;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
  };
}

export async function getAdminUserDTO(userId: string): Promise<AdminUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: 'admin' },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getStaffUserDTO(userId: string): Promise<StaffUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: 'staff' },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getCustomerUserDTO(userId: string): Promise<CustomerUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, role: 'customer' },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as RoleDTO,
    createdAt: user.createdAt.toISOString(),
  };
}
```

---

## 4. Middleware Protection

File: `middleware.ts` (or update existing)

Protect `/admin/**` and `/staff/**` routes:
- Check session exists
- Check `session.user.role === 'admin'` for `/admin/**`
- Check `session.user.role === 'staff'` for `/staff/**`
- Redirect to appropriate login page if not authorized

### 4.1 Server-side Authorization

Middleware protects page navigation. All server actions and API routes under `/admin/**` and `/staff/**` must also verify the user's role.

Middleware is for routing/UX. Server-side authorization is the final enforcement.

```typescript
'use server';

import { getSession } from '@/lib/actions/auth-actions';

export async function adminAction(...) {
  const session = await getSession();
  if (session?.user?.role !== 'admin') {
    return { error: 'Unauthorized' };
  }
  // proceed with action
}

export async function staffAction(...) {
  const session = await getSession();
  if (session?.user?.role !== 'staff') {
    return { error: 'Unauthorized' };
  }
  // proceed with action
}
```

---

## 5. Seed

File: `prisma/seed.ts`

Better-auth stores credentials (password hash) in the `account` table linked to `user`, not directly on the `user` table. Use **Option B** (Prisma + hashPassword) — verified viable for seed scripts.

**Note:** `auth.api.signUpEmail()` is NOT callable from seed scripts — it's an HTTP endpoint handler, not a standalone function.

### 5.1 Admin Seed

```typescript
import { hashPassword } from 'better-auth/crypto'
import { prisma } from '@/lib/prisma'
import { generateId } from '@better-auth/core/utils/id'

// Requires ADMIN_EMAIL and ADMIN_PASSWORD env vars — no fallback values
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required");
}

// 1. Create admin user with role
const admin = await prisma.user.create({
  data: {
    email: adminEmail,
    name: 'Admin',
    role: 'admin',
  },
});

// 2. Create account record with hashed password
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

### 5.2 Staff Seed

```typescript
// Requires STAFF_EMAIL and STAFF_PASSWORD env vars — no fallback values
const staffEmail = process.env.STAFF_EMAIL;
const staffPassword = process.env.STAFF_PASSWORD;

if (!staffEmail || !staffPassword) {
  throw new Error("STAFF_EMAIL and STAFF_PASSWORD env vars are required");
}

// 1. Create staff user with role
const staff = await prisma.user.create({
  data: {
    email: staffEmail,
    name: 'Staff',
    role: 'staff',
  },
});

// 2. Create account record with hashed password
await prisma.account.create({
  data: {
    id: generateId(),
    userId: staff.id,
    accountId: staff.email,
    providerId: 'credential',
    password: await hashPassword(staffPassword),
  },
});
```

---

## 6. Files to Change

| Layer | File | Change |
|-------|------|--------|
| Config | `lib/auth.ts` | Add `user.additionalFields.role` config |
| DTO | `lib/dto/user.ts` | New — `SessionUserDTO`, `AdminUserDTO`, `StaffUserDTO`, `CustomerUserDTO`, `RoleDTO` |
| DAL | `data/user-dto.ts` | New — `getSessionUserDTO()`, `getAdminUserDTO()`, `getStaffUserDTO()`, `getCustomerUserDTO()` |
| Seed | `prisma/seed.ts` | Add admin and staff user creation with `role` |
| Route | `app/(public)/auth/admin/login/page.tsx` | New admin login page |
| Component | `app/(public)/auth/admin/login/_components/admin-login-form.tsx` | New admin login form |
| Route | `app/(public)/auth/staff/login/page.tsx` | New staff login page |
| Component | `app/(public)/auth/staff/login/_components/staff-login-form.tsx` | New staff login form |
| Middleware | `middleware.ts` | Protect `/admin/**` and `/staff/**` routes with role check |

---

## 8. Security Measures

| Measure | Implementation |
|---------|---------------|
| `input: false` on `role` | Server-only — better-auth ignores any `role` value sent by client during signup/login |
| Middleware guard | `session.user.role === 'admin'` check on `/admin/**`, `session.user.role === 'staff'` on `/staff/**` |
| Authorization | Single session model — authorization via `role` field, not separate sessions |

---

## 9. Future Consideration: Better-Auth Admin Plugin

Better-auth has an **Admin plugin** designed for administrative capabilities:
- Admin dashboard
- User management (banning, impersonation, role changes)
- Listing users

If long-term admin features are planned, evaluate this plugin before locking in a custom `userType`-only authorization model.

## 10. Out of Scope

- Rate limiting (removed)
- Failed login logging (removed)
- Role + permissions system (deferred — use simple role for now)
- Better-auth Admin plugin (deferred — use simple role for now)
- `/staff/**` pages (deferred — only login and middleware protection)
