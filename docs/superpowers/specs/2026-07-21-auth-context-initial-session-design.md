# Auth Context: Server-Seeded Initial Session

**Date:** 2026-07-21
**Status:** APPROVED
**Stack:** Next.js 16 + Better Auth

---

## Overview

Seed the `AuthProvider` with the session from the server on first render, eliminating the client-side `useEffect` fetch on initial page load.

---

## Changes

### `app/layout.tsx`

Server component. Call `getSession()` and pass result to `<AuthProvider>`.

```typescript
import { getSession } from '@/lib/actions/auth-actions';

export default async function RootLayout({ children }) {
  const session = await getSession();

  return (
    <html ...>
      <body>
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

### `lib/auth-context.tsx`

Accept `initialSession` prop. Seed state from it on mount. No `useEffect` fetch.

```typescript
'use client';

import { createContext, useContext, ReactNode, useState } from 'react';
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
  initialSession: Awaited<ReturnType<typeof getSession>>;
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

---

## Behavior

| Scenario | Result |
|----------|--------|
| Server-rendered with session | `user` populated from `initialSession` immediately, no loading state |
| Server-rendered without session | `user` is `null`, no loading state |

No `useEffect`. No client-side `getSession()` call on initial load.

---

## Files Changed

| File | Change |
|------|--------|
| `app/layout.tsx` | Import `getSession`, call server-side, pass to `AuthProvider` |
| `lib/auth-context.tsx` | Accept `initialSession` prop, seed state from it, remove `useEffect` |

---

## Verification

- [ ] Logged-in user sees navbar update immediately on page load (no loading flash)
- [ ] Logged-out user sees `user: null` immediately
- [ ] `login()`, `signup()`, `logout()` server actions still work
- [ ] `useAuth()` returns correct `user` and `isLoading` values
