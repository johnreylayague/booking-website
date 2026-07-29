# Admin & Customer User Type Split — Design Spec

**Date:** 2026-07-29
**Status:** Draft

---

## Overview

Add user type differentiation (admin/customer) to the auth system using better-auth + Prisma/MySQL. Admin accounts created via seed only.

---

## 1. Database Migration

Use better-auth's `additionalFields` to add `userType` to the user table.

**`lib/auth.ts` — auth config:**
```typescript
user: {
  additionalFields: {
    userType: {
      type: ["admin", "customer"],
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
| userType | enum('admin', 'customer') | 'customer' |

- New customer signups automatically get `userType = 'customer'`
- Seed admin sets `userType = 'admin'`

---

## 2. Auth Routes

| Route | Auth Type | Description |
|-------|-----------|-------------|
| `/auth/login` | Customer | Existing login (no changes) |
| `/auth/signup` | Customer | Existing signup — auto sets `userType = 'customer'` |
| `/auth/admin/login` | Admin | **NEW** — Admin-only login page |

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

---

## 3. Session Extension

Better-auth's `additionalFields` exposes `userType` through the authenticated user/session returned by its APIs. After running `npx auth migrate` and regenerating types, verify that `session.user.userType` is available in both server and client helpers. TypeScript types may need regeneration even if runtime data is present.

---

## 3.1 DTO Layer

File: `lib/dto/user.ts` (new)

```typescript
export type UserTypeDTO = 'admin' | 'customer';

export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
  userType: UserTypeDTO;
}

export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  userType: UserTypeDTO;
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
import type { SessionUserDTO, AdminUserDTO } from '@/lib/dto/user';

export async function getSessionUserDTO(): Promise<SessionUserDTO | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    userType: (session.user as any).userType as UserTypeDTO,
  };
}

export async function getAdminUserDTO(userId: string): Promise<AdminUserDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId, userType: 'admin' },
  });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    userType: user.userType as UserTypeDTO,
    createdAt: user.createdAt.toISOString(),
  };
}
```

---

## 4. Middleware Protection

File: `middleware.ts` (or update existing)

Protect `/admin/**` routes:
- Check session exists
- Check `session.user.userType === 'admin'`
- Redirect to `/auth/admin/login` if not authorized

### 4.1 Server-side Authorization

Middleware protects page navigation. All server actions and API routes under `/admin/**` must also verify `session.user.userType === 'admin'`.

Middleware is for routing/UX. Server-side authorization is the final enforcement.

```typescript
'use server';

import { getSession } from '@/lib/actions/auth-actions';

export async function adminAction(...) {
  const session = await getSession();
  if (session?.user?.userType !== 'admin') {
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

```typescript
import { hashPassword } from 'better-auth/crypto'
import { prisma } from '@/lib/prisma'

// Requires ADMIN_EMAIL and ADMIN_PASSWORD env vars — no fallback values
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword) {
  throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required");
}

// 1. Create user with userType
const admin = await prisma.user.create({
  data: {
    email: adminEmail,
    name: 'Admin',
    userType: 'admin',
  },
});

// 2. Create account record with hashed password
await prisma.account.create({
  data: {
    id: generateId(),           // better-auth uses generateId for IDs
    userId: admin.id,
    accountId: admin.email,     // accountId = email for credential auth
    providerId: 'credential',
    password: await hashPassword(adminPassword),
  },
});
```

---

## 6. Files to Change

| Layer | File | Change |
|-------|------|--------|
| Config | `lib/auth.ts` | Add `user.additionalFields.userType` config |
| DTO | `lib/dto/user.ts` | New — `SessionUserDTO`, `AdminUserDTO` |
| DAL | `data/user-dto.ts` | New — `getSessionUserDTO()`, `getAdminUserDTO()` |
| Seed | `prisma/seed.ts` | Add admin user creation with `userType: 'admin'` |
| Route | `app/(public)/auth/admin/login/page.tsx` | New admin login page |
| Component | `app/(public)/auth/admin/login/_components/admin-login-form.tsx` | New admin login form |
| Middleware | `middleware.ts` | Protect `/admin/**` routes with `userType` check |

---

## 8. Security Measures

| Measure | Implementation |
|---------|---------------|
| `input: false` on `userType` | Server-only — better-auth ignores any `userType` value sent by client during signup/login |
| Middleware guard | `session.user.userType === 'admin'` check on every `/admin/**` request |
| Authorization | Single session model — authorization via `userType` field, not separate sessions |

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
- User groups (deferred to future iteration)
- Better-auth Admin plugin (deferred — use `userType` for now)
