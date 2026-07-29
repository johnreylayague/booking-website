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

## 4. Middleware Protection

File: `middleware.ts` (or update existing)

Protect `/admin/**` routes:
- Check session exists
- Check `session.user.userType === 'admin'`
- Redirect to `/auth/admin/login` if not authorized

---

## 5. Seed

File: `prisma/seed.ts`

Better-auth stores credentials (password hash) in its own `account` table linked to `user`, not directly on the `user` table. The admin user must be created in a way compatible with better-auth's credential storage.

Approach:
1. Use `auth.api.signUpEmail()` to create the admin user (ensures correct credential storage)
2. Then update the `userType` to `'admin'` via Prisma

```typescript
// Create admin via better-auth API (handles password hashing)
const admin = await auth.api.signUpEmail({
  body: {
    email: 'admin@example.com',
    password: 'admin-secure-password',
    name: 'Admin',
  },
});

// Update userType to admin
await prisma.user.update({
  where: { id: admin.user.id },
  data: { userType: 'admin' },
});
```

**Note:** Verify seed approach against current better-auth adapter version — credential storage may vary.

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
| `input: false` on `userType` | Server-only — better-auth ignores any `userType` value sent by client during signup/login |
| Middleware guard | `session.user.userType === 'admin'` check on every `/admin/**` request |
| Authorization | Single session model — authorization via `userType` field, not separate sessions |

---

## 8. Future Consideration: Better-Auth Admin Plugin

Better-auth has an **Admin plugin** designed for administrative capabilities:
- Admin dashboard
- User management (banning, impersonation, role changes)
- Listing users

If long-term admin features are planned, evaluate this plugin before locking in a custom `userType`-only authorization model.

## 9. Out of Scope

- Rate limiting (removed)
- Failed login logging (removed)
- User groups (deferred to future iteration)
- Better-auth Admin plugin (deferred — use `userType` for now)
