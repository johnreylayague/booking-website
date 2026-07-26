# Navbar Server Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert `Navbar` to a server component that calls `getSession()` directly, extracting mobile menu toggle into a separate client component.

**Architecture:**
- `Navbar` (server) — async, calls `getSession()` at render time, renders all navigation links and user/auth state
- `MobileMenuToggle` (client) — thin wrapper managing `mobileMenuOpen` state, renders mobile nav panel inside `Navbar`
- `logout` server action stays as-is (already `action={}` form binding, works from server components)

**Tech Stack:** Next.js App Router, React Server Components, better-auth

---

## File Map

| File | Action |
|------|--------|
| `components/shared/navbar.tsx` | Modify — remove `'use client'`, remove `useEffect`/`useState`, call `getSession()` directly |
| `components/shared/mobile-menu.tsx` | Create — new client component wrapping mobile toggle + mobile nav panel |

---

## Task 1: Create `MobileMenuToggle` client component

**Files:**
- Create: `components/shared/mobile-menu.tsx`
- Modify: `components/shared/navbar.tsx`

- [ ] **Step 1: Create `components/shared/mobile-menu.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MenuIcon, XIcon } from 'lucide-react';

interface MobileMenuToggleProps {
  user: { name: string } | null;
  children: React.ReactNode;
}

export function MobileMenuToggle({ user, children }: MobileMenuToggleProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <button
        className="md:hidden"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <XIcon /> : <MenuIcon />}
      </button>

      {mobileMenuOpen && (
        <div className="md:hidden border-t p-4">
          <nav className="flex flex-col gap-4">
            <Link href="/" onClick={() => setMobileMenuOpen(false)}>
              Courts
            </Link>
            <Link href="/bookings" onClick={() => setMobileMenuOpen(false)}>
              My Bookings
            </Link>
            {user ? (
              <>
                <Link href="/profile" onClick={() => setMobileMenuOpen(false)}>
                  Profile
                </Link>
                {children}
              </>
            ) : (
              <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 2: Verify file was created**

Run: `ls components/shared/mobile-menu.tsx`

- [ ] **Step 3: Commit**

```bash
git add components/shared/mobile-menu.tsx
git commit -m "feat(navbar): extract mobile menu toggle to client component"
```

---

## Task 2: Refactor `Navbar` to server component

**Files:**
- Modify: `components/shared/navbar.tsx`

- [ ] **Step 1: Read current `navbar.tsx` to get exact content**

Run: `cat components/shared/navbar.tsx`

- [ ] **Step 2: Replace `navbar.tsx` with server component version**

```tsx
import Link from 'next/link';
import { getSession, logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon } from 'lucide-react';
import { MobileMenuToggle } from './mobile-menu';

export async function Navbar() {
  const session = await getSession();
  const user = session?.user ?? null;

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <CalendarIcon className="size-6" />
          <span className="font-heading text-lg font-semibold">
            CourtAccess
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          <Link
            href="/"
            className="text-sm font-medium hover:text-foreground/80"
          >
            Courts
          </Link>
          <Link
            href="/bookings"
            className="text-sm font-medium hover:text-foreground/80"
          >
            My Bookings
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-4">
              <Link href="/profile">
                <Button variant="ghost" size="sm">
                  <UserIcon className="size-4 mr-2" />
                  {user.name}
                </Button>
              </Link>
              <form action={logout}>
                <Button variant="outline" size="sm" type="submit">
                  Logout
                </Button>
              </form>
            </div>
          ) : (
            <Link href="/auth">
              <Button size="sm">Sign In</Button>
            </Link>
          )}
        </div>

        <MobileMenuToggle user={user}>
          <form action={logout}>
            <Button variant="outline" type="submit">
              Logout
            </Button>
          </form>
        </MobileMenuToggle>
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Run lint check**

Run: `npm run lint`
Expected: No errors related to navbar or mobile-menu

- [ ] **Step 4: Commit**

```bash
git add components/shared/navbar.tsx
git commit -m "feat(navbar): convert to server component, getSession() on server"
```

---

## Task 3: Smoke test

**Files:**
- None (runtime verification)

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Verify page loads**

Open: `http://localhost:3000`
Expected: Navbar renders with "CourtAccess", navigation links, and Sign In button (or user name if logged in)

- [ ] **Step 3: Verify mobile menu toggle works**

Resize to mobile view or use browser dev tools.
Expected: Hamburger icon visible; clicking it opens mobile nav panel.

- [ ] **Step 4: Stop dev server**

Run: `Ctrl+C`

---

## Self-Review Checklist

- [ ] `Navbar` has no `'use client'` directive
- [ ] `Navbar` has no `useState` or `useEffect`
- [ ] `Navbar` calls `await getSession()` directly (async function)
- [ ] `MobileMenuToggle` has `'use client'` directive
- [ ] `MobileMenuToggle` contains all `mobileMenuOpen` state logic
- [ ] Logout form (server action) still wired up in both desktop and mobile views
- [ ] No TypeScript errors from `npm run build`
