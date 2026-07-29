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

Better-auth's `additionalFields` automatically exposes `userType` in the session object. No extra config needed — `session.user.userType` is available after login.

---

## 4. Middleware Protection

File: `middleware.ts` (or update existing)

Protect `/admin/**` routes:
- Check session exists
- Check `session.user.userType === 'admin'`
- Redirect to `/auth/admin/login` if not authorized

---

## 5. Seed

File: `prisma/seed.ts`

Add admin user creation:
```typescript
await prisma.user.create({
  data: {
    email: 'admin@example.com',
    name: 'Admin',
    userType: 'admin',
    // ... other required fields
  },
});
```

---

## 6. Files to Change

| File | Change |
|------|--------|
| `lib/auth.ts` | Add `user.additionalFields.userType` config |
| `prisma/seed.ts` | Add admin user creation with `userType: 'admin'` |
| `app/(public)/auth/admin/login/page.tsx` | New admin login page |
| `app/(public)/auth/admin/login/_components/admin-login-form.tsx` | New admin login form |
| `middleware.ts` | Protect `/admin/**` routes with `userType` check |

---

## 7. Security Measures

| Measure | Implementation |
|---------|---------------|
| `input: false` on `userType` | Server-only — cannot be set via signup/login API |
| Middleware guard | `userType` check on every `/admin/**` request |
| Separate session | Admin session isolated from customer session |

---

## 8. Out of Scope

- Rate limiting (removed)
- Failed login logging (removed)
- User groups (deferred to future iteration)
