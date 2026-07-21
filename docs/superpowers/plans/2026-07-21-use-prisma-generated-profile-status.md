# Use Prisma-Generated ProfileStatus Enum

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hand-written `ProfileStatusName` enum in `lib/enums/profile-status.ts` with the Prisma-generated `ProfileStatus` const object from `prisma/generated/prisma/enums.ts`.

**Architecture:** The Prisma schema defines `enum ProfileStatus { ACTIVE SUSPENDED }` which generates a TypeScript `const` object at `prisma/generated/prisma/enums.ts`. All imports of `ProfileStatusName` are redirected to `ProfileStatus` from that generated file. No schema changes needed.

**Tech Stack:** TypeScript, Prisma-generated types

---

## File Map

| File | Action |
|------|--------|
| `lib/enums/profile-status.ts` | **Delete** |
| `lib/actions/profile-actions.ts` | Modify import + usage |
| `lib/queries/profile.ts` | Modify import + usage |
| `app/(main)/profile/page.tsx` | Modify import + usage |
| `tests/profile-crud.spec.ts` | Modify import + usage |

**Generated enum source:** `prisma/generated/prisma/enums.ts`
```typescript
export const ProfileStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED'
} as const
export type ProfileStatus = (typeof ProfileStatus)[keyof typeof ProfileStatus]
```

---

## Task 1: Update `lib/actions/profile-actions.ts`

**Files:** Modify: `lib/actions/profile-actions.ts`

- [ ] **Step 1: Update import**

Old:
```typescript
import { ProfileStatusName } from '@/lib/enums/profile-status';
```

New:
```typescript
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
```

- [ ] **Step 2: Update usage**

Old:
```typescript
profileStatus: ProfileStatusName.ACTIVE,
```

New:
```typescript
profileStatus: ProfileStatus.ACTIVE,
```

---

## Task 2: Update `lib/queries/profile.ts`

**Files:** Modify: `lib/queries/profile.ts`

- [ ] **Step 1: Update import**

Old:
```typescript
import { ProfileStatusName } from '@/lib/enums/profile-status';
```

New:
```typescript
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
```

- [ ] **Step 2: Update type annotations**

Old:
```typescript
profileStatus?: ProfileStatusName;
```

New (two occurrences — `createProfile` and `updateProfile` params):
```typescript
profileStatus?: ProfileStatus;
```

---

## Task 3: Update `app/(main)/profile/page.tsx`

**Files:** Modify: `app/(main)/profile/page.tsx`

- [ ] **Step 1: Update import**

Old:
```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

New:
```typescript
import { ProfileStatus } from "@/prisma/generated/prisma/enums";
```

- [ ] **Step 2: Update usage**

Old:
```typescript
const isActive = profile?.profileStatus === ProfileStatusName.ACTIVE;
```

New:
```typescript
const isActive = profile?.profileStatus === ProfileStatus.ACTIVE;
```

---

## Task 4: Update `tests/profile-crud.spec.ts`

**Files:** Modify: `tests/profile-crud.spec.ts`

- [ ] **Step 1: Update import**

Old:
```typescript
import { ProfileStatusName } from "@/lib/enums/profile-status";
```

New:
```typescript
import { ProfileStatus } from "@/prisma/generated/prisma/enums";
```

- [ ] **Step 2: Update comment**

Old:
```typescript
// isActive should be true because profileStatus === ProfileStatusName.ACTIVE
```

New:
```typescript
// isActive should be true because profileStatus === ProfileStatus.ACTIVE
```

---

## Task 5: Delete `lib/enums/profile-status.ts`

**Files:** Delete: `lib/enums/profile-status.ts`

- [ ] **Step 1: Delete the file**

Confirm the file has no other consumers outside the 4 files above before deleting.

---

## Task 6: Verify TypeScript compilation

- [ ] **Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors related to `ProfileStatus` or `ProfileStatusName`

---

## Self-Review Checklist

- [ ] All `ProfileStatusName` references replaced with `ProfileStatus`
- [ ] All imports point to `@/prisma/generated/prisma/enums`
- [ ] `lib/enums/profile-status.ts` deleted
- [ ] `npx tsc --noEmit` passes
- [ ] No placeholder or TODO remaining in changed files
