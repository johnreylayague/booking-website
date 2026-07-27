# Move Session Fetch to PublicLayout — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `getSession()` from `Navbar` to `app\(public)\layout.tsx`, pass `user` as prop to Navbar.

**Architecture:** PublicLayout fetches session and passes `user` prop to Navbar. Navbar becomes a pure presentational Server Component with no direct session logic.

**Tech Stack:** Next.js App Router, Server Components, better-auth

---

## File Map

- **Modify:** `app\(public)\layout.tsx` — add getSession call, pass user to Navbar
- **Modify:** `components/shared/navbar.tsx` — remove getSession, accept user as prop
- **No change needed:** `components/shared/mobile-menu.tsx` — already receives user as prop with compatible type

---

## Tasks

### Task 1: Update PublicLayout to fetch session

**Files:**
- Modify: `app\(public)\layout.tsx`

- [ ] **Step 1: Add getSession import and call**

```tsx
import { getSession } from '@/lib/actions/auth-actions';
```

- [ ] **Step 2: Fetch session in PublicLayout component**

```tsx
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const user = session?.user ?? null;

  return (
    <>
      <Navbar user={user} />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add "app/(public)/layout.tsx"
git commit -m "feat(layout): fetch session in PublicLayout"
```

---

### Task 2: Update Navbar to receive user as prop

**Files:**
- Modify: `components/shared/navbar.tsx`
- Import: `User` type from `@/lib/types`

- [ ] **Step 1: Update import — remove getSession, add User type**

```tsx
import Link from 'next/link';
import { logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';
import type { User } from '@/lib/types';
```

- [ ] **Step 2: Update Navbar signature and remove session logic**

Change from:
```tsx
export async function Navbar() {
  const session = await getSession();
  const user = session?.user ?? null;
  console.log(user);
  return (
```

To:
```tsx
export async function Navbar({ user }: { user: User | null }) {
  return (
```

- [ ] **Step 3: Commit**

```bash
git add components/shared/navbar.tsx
git commit -m "refactor(navbar): receive user as prop from layout"
```

---

### Task 3: Verify build passes

- [ ] **Step 1: Run type check**

```bash
npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 2: Run dev server briefly to smoke test**

```bash
npm run dev &
sleep 5
curl -s http://localhost:3000 | head -50
```

Expected: Page loads without errors

---

## Spec Coverage Check

| Spec Section | Task |
|---------------|------|
| Import getSession in layout | Task 1 |
| Fetch session in layout | Task 1 |
| Pass user to Navbar | Task 1 |
| Remove getSession from Navbar | Task 2 |
| Remove console.log | Task 2 |
| Change Navbar signature to receive user | Task 2 |
| MobileMenuToggle already receives user prop | No change needed |

---

## Edge Cases

- **MobileMenuToggle prop type:** Currently typed as `{ name: string } | null`. Passing `User | null` is compatible since `User` has `name: string`. No type error expected.
- **logout action:** Still works via server actions — no changes needed.
- **No UI changes:** All conditional rendering (user ? ... : ...) preserved identically.
