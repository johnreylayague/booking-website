# MobileMenuToggle User Type Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix TypeScript error where `MobileMenuToggle` receives `string | undefined` instead of proper user object. Update `MobileMenuToggle` to use `BetterAuthSessionResponse['user']` type and fix `Navbar` to pass full user object.

**Architecture:** Two-file change: (1) Update `mobile-menu.tsx` to use proper better-auth user type, (2) Update `navbar.tsx` to pass `user?.user ?? null` instead of `user?.user.name`.

**Tech Stack:** Next.js, TypeScript, better-auth

---

## File Structure

| File | Change |
|------|--------|
| `components\shared\mobile-menu.tsx` | Modify - Update `MobileMenuToggleProps` user type to `BetterAuthSessionResponse['user']` |
| `components\shared\navbar.tsx` | Modify - Pass `user?.user ?? null` to MobileMenuToggle instead of `user?.user.name` |

---

## Task 1: Fix mobile-menu.tsx User Type

**Files:**
- Modify: `components\shared\mobile-menu.tsx:1-12`

**Steps:**

- [ ] **Step 1: Update mobile-menu.tsx imports and props type**

Replace lines 1-12 in `components\shared\mobile-menu.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MenuIcon, XIcon } from 'lucide-react';
import { auth } from '@/lib/auth';

type BetterAuthSessionResponse = Awaited<
  ReturnType<typeof auth.api.getSession>
>;

interface MobileMenuToggleProps {
  user: BetterAuthSessionResponse['user'];
  children: React.ReactNode;
}
```

Note: `BetterAuthSessionResponse['user']` is `{ id: string; name: string; email: string; ... } | null` from better-auth.

- [ ] **Step 2: Commit**

```bash
git add "components/shared/mobile-menu.tsx"
git commit -m "fix(mobile-menu): use BetterAuthSessionResponse['user'] type"
```

---

## Task 2: Fix navbar.tsx MobileMenuToggle Call

**Files:**
- Modify: `components\shared\navbar.tsx:60`

**Steps:**

- [ ] **Step 1: Update navbar.tsx MobileMenuToggle user prop**

Replace line 60 in `components\shared\navbar.tsx`:

```tsx
<MobileMenuToggle user={user?.user ?? null}>
```

Note: `user` is the full `BetterAuthSessionResponse` (session + user), so `user?.user` is the actual user object or undefined. Using `?? null` converts undefined to null.

- [ ] **Step 2: Commit**

```bash
git add "components/shared/navbar.tsx"
git commit -m "fix(navbar): pass user?.user to MobileMenuToggle instead of user?.user.name"
```

---

## Verification

After both tasks, run:

```bash
npm run build 2>&1 | head -30
```

Expected: No TypeScript errors related to `mobile-menu.tsx` or `navbar.tsx`.
