# Auth Context: Server-Seeded Initial Session — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seed `AuthProvider` with the session from the server on first render, eliminating the client-side `useEffect` fetch.

**Architecture:** Server component (`layout.tsx`) calls `getSession()` and passes the result as `initialSession` to the client `AuthProvider`, which seeds its `user` state from the prop directly.

**Tech Stack:** Next.js 16, Better Auth, React Context

---

## File Map

| File | Responsibility |
|------|----------------|
| `app/layout.tsx` | Server component — calls `getSession()`, passes `initialSession` to `AuthProvider` |
| `lib/auth-context.tsx` | Client component — accepts `initialSession`, seeds `user` state from it, removes `useEffect` |

No new files. No tests to write (existing auth tests cover behavior).

---

## Task 1: Update `lib/auth-context.tsx`

**Files:**
- Modify: `lib/auth-context.tsx`

- [ ] **Step 1: Remove useEffect import and useEffect usage**

Replace the current `useEffect`-based initialization with direct seeding from `initialSession`:

```typescript
'use client';

import {
  createContext,
  useContext,
  ReactNode,
  useState,
} from 'react';
import { login, signup, logout } from '@/lib/actions/auth-actions';

interface User {
  id: string;
  name: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: typeof login;
  signup: typeof signup;
  logout: typeof logout;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({
  children,
  initialSession,
}: {
  children: ReactNode;
  initialSession: Awaited<ReturnType<typeof import('@/lib/actions/auth-actions').getSession>>;
}) {
  const [user, setUser] = useState<User | null>(() => {
    if (initialSession?.user) {
      return {
        id: initialSession.user.id,
        name: initialSession.user.name || '',
        email: initialSession.user.email,
      };
    }
    return null;
  });
  const [isLoading] = useState(false);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

**What changed:**
- Removed `useEffect` import
- Added `initialSession` prop with explicit type (the return type of `getSession()`)
- `user` state initialized directly from `initialSession?.user` via `useState` initializer function
- `isLoading` is always `false` — no async fetch needed

- [ ] **Step 2: Verify the file looks correct**

```bash
cat lib/auth-context.tsx
```
Expected: No `useEffect` import, `initialSession` prop present, `useState` initializer seeds from prop.

- [ ] **Step 3: Commit**

```bash
git add lib/auth-context.tsx && git commit -m "refactor(auth): seed user from initialSession prop, remove useEffect"
```

---

## Task 2: Update `app/layout.tsx`

**Files:**
- Modify: `app/layout.tsx`

- [ ] **Step 1: Import getSession and call it server-side**

Add `import { getSession } from '@/lib/actions/auth-actions';` and call it before render:

```typescript
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Syne } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/lib/auth-context';
import { getSession } from '@/lib/actions/auth-actions';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const syne = Syne({
  variable: '--font-syne',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'CourtAccess - Book Sports Courts Online',
  description: 'Book sports courts online',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${syne.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>
          <AuthProvider initialSession={session}>
            {children}
            <Toaster />
          </AuthProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
```

**What changed:**
- Added `import { getSession } from '@/lib/actions/auth-actions';`
- `RootLayout` is now `async`
- `const session = await getSession();` before return
- `<AuthProvider initialSession={session}>`

- [ ] **Step 2: Verify the file looks correct**

```bash
cat app/layout.tsx
```
Expected: `getSession` imported, function is `async`, session fetched before render, passed as `initialSession`.

- [ ] **Step 3: Commit**

```bash
git add app/layout.tsx && git commit -m "refactor(auth): fetch session server-side, pass to AuthProvider"
```

---

## Verification

After both tasks:
- [ ] `npm run build` completes without errors
- [ ] `npm run lint` passes
- [ ] Logged-in user sees `user` populated immediately on page load (no loading flash)
- [ ] Logged-out user sees `user: null` immediately
- [ ] Login, signup, logout still work via server actions
