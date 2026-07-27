# Fix Navbar Session Architecture — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the current Navbar implementation — resolve typo, clean up types, and ensure both layouts pass the session user (not full session) to Navbar.

**Architecture:** Both layouts extract `session.user` and pass it to Navbar. Navbar is a pure presentational Server Component that receives a user object (or null) as a prop. The user object is `NonNullable<Session>['user']`.

---

## File Map

- **Modify:** `app\(public)\layout.tsx` — extract `session.user` before passing to Navbar (matches customer layout pattern)
- **Modify:** `components/shared/navbar.tsx` — fix typo, clean up imports, fix type
- **No change:** `app\(protected)\(customer)\layout.tsx` — already correct

---

## Current Issues

1. **Typo:** `userPorfile` → `userProfile` in navbar.tsx
2. **Unused import:** `auth` imported but not used in navbar.tsx
3. **Layout inconsistency:** public layout passes full `session`, customer layout passes `session.user` — should be consistent
4. **Overly complex type:** `BetterAuthSessionResponse` in navbar — can simplify to just the user type

---

## Tasks

### Task 1: Fix navbar.tsx — typo, cleanup, correct type

**Files:**
- Modify: `components/shared/navbar.tsx`

- [ ] **Step 1: Fix typo — rename userPorfile to userProfile**

Find: `userPorfile` → Replace: `userProfile` (all occurrences)

- [ ] **Step 2: Remove unused `auth` import and simplify type**

Change:
```tsx
import { auth } from '@/lib/auth';

type BetterAuthSessionResponse = Awaited<
  ReturnType<typeof auth.api.getSession>
>;

export async function Navbar({ user }: { user: BetterAuthSessionResponse }) {
  const userProfile = user ? (user.user ?? null) : null;
```

To:
```tsx
export async function Navbar({ user }: { user: SessionUser }) {
  const userProfile = user;
```

Where `SessionUser` is defined as:
```tsx
type SessionUser = NonNullable<Awaited<ReturnType<typeof getSession>>>['user'];
```

- [ ] **Step 3: Commit**

```bash
git add components/shared/navbar.tsx
git commit -m "fix(navbar): rename userPorfile→userProfile, simplify session type"
```

---

### Task 2: Fix public layout to pass session.user (not full session)

**Files:**
- Modify: `app\(public)\layout.tsx`

- [ ] **Step 1: Extract session.user before passing to Navbar**

Change:
```tsx
const session = await getSession();

return (
  <>
    <Navbar user={session} />
```

To:
```tsx
const session = await getSession();
const user = session ? session.user ?? null : null;

return (
  <>
    <Navbar user={user} />
```

- [ ] **Step 2: Commit**

```bash
git add "app/(public)/layout.tsx"
git commit -m "fix(layout): pass user object to Navbar, not full session"
```

---

### Task 3: Verify build passes

- [ ] **Step 1: Run type check**

```bash
npx tsc --noEmit
```

Expected: No errors related to navbar or public layout

- [ ] **Step 2: Verify both layouts are consistent**

Run:
```bash
grep -n "Navbar user=" "app/(public)/layout.tsx" "app/(protected)/(customer)/layout.tsx"
```

Expected: Both pass `user={...}` where user is `session.user ?? null` (not full session)

---

## Spec Coverage

| Issue | Task |
|-------|------|
| Typo `userPorfile` | Task 1 |
| Unused `auth` import | Task 1 |
| Overcomplex type `BetterAuthSessionResponse` | Task 1 |
| Public layout passes full session instead of user | Task 2 |
| Layout consistency | Task 2 |
| Type verification | Task 3 |
