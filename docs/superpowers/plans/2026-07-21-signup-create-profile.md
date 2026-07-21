# Auto-Create Profile on Signup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After `auth.api.signUpEmail` succeeds in `signup` server action, create a corresponding Profile record.

**Architecture:** The `signup` action in `lib/actions/auth-actions.ts` calls `auth.api.signUpEmail()` (better-auth) which creates a `User` record. We create a `Profile` record immediately after using the same email and name from the signup data. Follows the same pattern as `court-actions.ts`: lookups via `lib/queries/*` helpers, mutations called directly in the action.

**Tech Stack:** Next.js 16, Better Auth, Prisma/MariaDB, Server Actions

---

## File Overview

| File | Role |
|------|------|
| `lib/actions/auth-actions.ts` | Contains `signup` action — needs modification to create Profile after successful sign-up |
| `lib/queries/profile.ts` | Exposes `createProfile` helper — imported and used by the action |
| `app/(main)/auth/page.tsx` | Contains `SignupForm` client component — already handles `errors.form` with `showFormError` toast |
| `prisma/schema.prisma` | Profile model fields: `id` (cuid), `fullName`, `email`, `phoneNumber`, `password`, `profileStatus` (enum ACTIVE/SUSPENDED) |

---

## Codebase Pattern Reference (`lib/actions/court-actions.ts`)

```typescript
// Imports from queries for lookups
import { getSportTypeByUuid, getVenueByUuid } from '@/lib/queries/court';

// In action: use query helpers, then prisma model methods directly
const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
if (!sportTypeDbRecord) {
  return { errors: { sportTypeUuid: ['Sport type not found'] } };
}
const sportTypeId = sportTypeDbRecord.id;
// ... then prisma.court.create({ data: { ... } })
```

The same pattern applies to profile: import `createProfile` from `lib/queries/profile`, call it after sign-up succeeds.

---

## Current State

The `signup` function calls `auth.api.signUpEmail()` and returns success, but **no Profile is created**:

```typescript
// lib/actions/auth-actions.ts:30-32
const response = await auth.api.signUpEmail({
  body: { email, password, name },
});
// response is unused — Profile is never created!
```

The `SignupForm` client (lines 135-139) already handles unexpected errors via toast:

```typescript
// app/(main)/auth/page.tsx:135-139
if (result?.errors?.form || result?.formErrors) {
  const msgs = result.errors?.form || result.formErrors;
  if (msgs?.length) showFormError(msgs.join(' '));
  return;
}
```

But the catch block currently returns `{ errors: { email: ['Failed to create account'] } }` which would not trigger the toast — it would try to set a field error instead.

---

## Profile Model Reference

```prisma
model Profile {
  id            String    @id @default(cuid())
  uuid          String    @unique @default(uuid())
  fullName      String
  email         String    @unique
  phoneNumber   String?
  password      String?
  emailVerified DateTime?
  profileStatus ProfileStatus @default(ACTIVE)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  image         String?   @db.Text

  @@map("profile")
}

enum ProfileStatus {
  ACTIVE
  SUSPENDED
}
```

---

## `createProfile` Reference (`lib/queries/profile.ts`)

```typescript
export async function createProfile(data: {
  fullName: string;
  email: string;
  phoneNumber: string;
  profileStatus?: ProfileStatus;
}) {
  return prisma.profile.create({ data });
}
```

---

## Task 1: Implement Profile creation in signup action

**Files:**
- Modify: `lib/actions/auth-actions.ts` (add import + replace try block)

- [ ] **Step 1: Add imports for createProfile and ProfileStatus enum**

```typescript
// lib/actions/auth-actions.ts — add to existing imports
import { getProfile, createProfile } from '@/lib/queries/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
```

- [ ] **Step 2: Replace the try block in signup with the following (reference implementation)**

```typescript
// lib/actions/auth-actions.ts — replace the try block in signup
  try {
    // Check if email already exists in Profile table (unique constraint)
    const existingProfile = await prisma.profile.findUnique({
      where: { email },
    });
    if (existingProfile) {
      return { errors: { email: ['Email already exists'] } };
    }

    await auth.api.signUpEmail({
      body: { email, password, name },
    });

    // Create Profile after successful sign-up
    // Follows court-actions.ts pattern: use query helper from lib/queries/profile
    await createProfile({
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    revalidatePath('/');
    return { message: 'Account created successfully', success: true };
  } catch (error) {
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
```

Note: The catch uses `errors: { form: [...] }` so the client `SignupForm` (line 135) will trigger `showFormError` toast for any unexpected errors.

---

## Task 2: Commit

- [ ] **Step 1: Stage and commit**

```bash
git add lib/actions/auth-actions.ts
git commit -m "feat(auth): create Profile record after successful signup

Follows court-actions.ts pattern: use createProfile from lib/queries/profile.
Catch block uses errors.form so client shows toast on unexpected errors.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

---

## Verification

After implementation:

1. Sign up with a new email via `/auth`
2. Go to `/profile`
3. Verify name and email are displayed correctly
