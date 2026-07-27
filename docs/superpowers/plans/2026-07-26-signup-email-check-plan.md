# Signup Email Duplicate Check — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix signup to check for duplicate emails on the User table instead of Profile.

**Architecture:** Replace `prisma.profile.findUnique` with `prisma.user.findUnique` in `lib/actions/auth-actions.ts` line 37. The rest of the flow (better-auth signUp + createProfile) remains unchanged.

**Tech Stack:** Next.js, Prisma, better-auth

---

### Task 1: Update duplicate email check in signup

**Files:**
- Modify: `lib/actions/auth-actions.ts:36-47`

- [ ] **Step 1: Change profile lookup to user lookup**

Read line 36-47 of `lib/actions/auth-actions.ts`:
```ts
// Current (line 36-47):
const existingProfile = await prisma.profile.findUnique({
  where: { email },
});

if (existingProfile) {
  return {
    errors: {
      email: ['Email already exists'],
    },
  };
}
```

Replace with:
```ts
// Updated:
const existingUser = await prisma.user.findUnique({
  where: { email },
});

if (existingUser) {
  return {
    errors: {
      email: ['Email already exists'],
    },
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Run linter**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add lib/actions/auth-actions.ts
git commit -m "fix: check duplicate email on User table instead of Profile"
```
