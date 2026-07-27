# Navbar Session Type Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix TypeScript error where `Navbar` receives full session object but expects only the user object. The component's `user` prop type must match `BetterAuthSessionResponse` from better-auth.

**Architecture:** Two-file change: (1) Update `navbar.tsx` to use `BetterAuthSessionResponse` type imported directly from `auth.api.getSession`, (2) Update `layout.tsx` to pass `session?.user` instead of the full `session` object.

**Tech Stack:** Next.js, TypeScript, better-auth

---

## File Structure

| File | Change |
|------|--------|
| `components\shared\navbar.tsx` | Modify - Change `SessionUser` type to `BetterAuthSessionResponse`, update import |
| `app\(public)\layout.tsx` | Modify - Pass `session?.user` instead of `session` |

---

## Task 1: Fix navbar.tsx Type

**Files:**
- Modify: `components\shared\navbar.tsx:1-9`

**Steps:**

- [ ] **Step 1: Update navbar.tsx imports and type**

Replace lines 1-9 in `components\shared\navbar.tsx`:

```tsx
import Link from 'next/link';
import { auth } from '@/lib/auth';
import { logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';

type BetterAuthSessionResponse = Awaited<ReturnType<typeof auth.api.getSession>>;

export async function Navbar({ user }: { user: BetterAuthSessionResponse['user'] }) {
```

Note: The `user` prop type is `BetterAuthSessionResponse['user']` which is the user object or null directly from better-auth's `getSession` response.

- [ ] **Step 2: Commit**

```bash
git add components\shared\navbar.tsx
git commit -m "fix(navbar): use BetterAuthSessionResponse type from auth.api.getSession"
```

---

## Task 2: Fix layout.tsx to Pass user Property

**Files:**
- Modify: `app\(public)\layout.tsx:10-14`

**Steps:**

- [ ] **Step 1: Update layout.tsx to extract user and pass to Navbar**

Replace lines 10-14 in `app\(public)\layout.tsx`:

```tsx
const session = await getSession();
const user = session?.user ?? null;

return (
  <>
    <Navbar user={user} />
```

Note: Extracting `session?.user ?? null` into a variable keeps the JSX clean and explicit about null handling.

- [ ] **Step 2: Commit**

```bash
git add app\(public)\layout.tsx
git commit -m "fix(layout): pass session.user to Navbar instead of full session"
```

---

## Verification

After both tasks, run:

```bash
npm run build
```

Expected: No TypeScript errors in `navbar.tsx` or `layout.tsx`.
