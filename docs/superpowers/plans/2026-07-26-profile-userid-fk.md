# Profile userId FK — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix `getProfile()` by linking `Profile` to `User` via `userId` FK, updating all callers to pass/use this field correctly.

**Architecture:** `Profile.userId` (nanoid string) references `User.id`. All profile lookups use `userId` instead of the mismatched `uuid` field. `createProfile` now requires `userId`. `auth-actions.ts` captures user ID from `signUpEmail` response.

**Tech Stack:** Prisma ORM, better-auth, Next.js

---

## File Map

| File | Changes |
|------|---------|
| `lib/queries/profile.ts` | `getProfile()` uses `userId`, `createProfile()` takes `userId` |
| `lib/actions/auth-actions.ts` | Capture `user.id` from signUpEmail, pass to `createProfile` |
| `lib/actions/profile-actions.ts` | Pass `userId` to `createProfile` |
| `prisma/generated/` | Regenerate types |

---

## Task 1: Update `lib/queries/profile.ts`

**Files:**
- Modify: `lib/queries/profile.ts`

- [ ] **Step 1: Update `getProfile()` lookup**

```ts
// lib/queries/profile.ts:10-12 — change uuid → userId
return prisma.profile.findUnique({
  where: { userId: session.user.id },
});
```

- [ ] **Step 2: Update `createProfile()` to accept and pass `userId`**

```ts
// lib/queries/profile.ts:15-22 — add userId to params and data
export async function createProfile(data: {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  profileStatus?: ProfileStatus;
}) {
  return prisma.profile.create({ data });
}
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: Errors in callers of `createProfile` (auth-actions.ts, profile-actions.ts) — these are expected until tasks 2 and 3

---

## Task 2: Update `lib/actions/auth-actions.ts`

**Files:**
- Modify: `lib/actions/auth-actions.ts:49-63`

- [ ] **Step 1: Capture user from `signUpEmail` response**

```ts
// auth-actions.ts:49-63 — capture user.id and pass to createProfile
const user = await auth.api.signUpEmail({
  body: {
    email,
    password,
    name,
  },
});

// Create Profile after successful sign-up
await createProfile({
  userId: user.id,
  fullName: name,
  email,
  phoneNumber: phone || '',
  profileStatus: ProfileStatus.ACTIVE,
});
```

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: Errors in profile-actions.ts only

---

## Task 3: Update `lib/actions/profile-actions.ts`

**Files:**
- Modify: `lib/actions/profile-actions.ts`

- [ ] **Step 1: Pass `userId` to `createProfile()`**

First, get session to access user id (same pattern as `getProfile`):

```ts
// profile-actions.ts:4 — add auth import
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

// profile-actions.ts — update saveProfile to get session and pass userId
export async function saveProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  // ... existing validation ...

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { errors: { form: ['Not authenticated'] } };
  }

  try {
    let profile = await getProfile();

    if (!profile) {
      await createProfile({
        userId: session.user.id,
        fullName: data.fullName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        profileStatus: ProfileStatus.ACTIVE,
      });
    } else {
      await updateProfile(profile.uuid, data);
    }
    // ...
  }
}
```

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 4: Regenerate Prisma types

**Files:**
- Modify: `prisma/generated/`

- [ ] **Step 1: Run `prisma generate`**

Run: `npx prisma generate`
Expected: Types regenerated for `Profile` model including `userId` field

- [ ] **Step 2: Final TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors

---

## Task 5: Verify with database

**Files:**
- None (read-only verification)

- [ ] **Step 1: Check profile has userId column**

```sql
SELECT id, userId, uuid, email FROM profile LIMIT 3;
```

Expected: `userId` column exists with nanoid values matching `user.id`

- [ ] **Step 2: Run Playwright profile tests**

Run: `npx playwright test tests/profile-crud.spec.ts`
Expected: All tests pass

---

## Task 6: Commit

- [ ] **Step 1: Commit changes**

```bash
git add lib/queries/profile.ts lib/actions/auth-actions.ts lib/actions/profile-actions.ts
git commit -m "fix: link Profile to User via userId FK

- getProfile() now uses userId instead of uuid
- createProfile() requires userId from auth user
- auth-actions: capture user.id from signUpEmail response
- profile-actions: pass userId when creating profile"
```
