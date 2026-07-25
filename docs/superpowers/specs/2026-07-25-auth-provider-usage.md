# Auth Architecture: Server-Side Session with Route Groups

## Overview

Replace client-side `AuthProvider` context pattern with server-side session checking via `getSession()` in layout components.

**Why:**
- Simplifies auth architecture — no client context needed
- Session checked at the layout level, not per-component
- Better SSR — no hydration mismatch on auth state
- Clear separation between public, customer, and admin routes

## Route Structure

```
app/
├── (public)/                           # Public routes (no auth required)
│   ├── layout.tsx                      # Navbar + Footer shell
│   ├── page.tsx                        # Home page
│   ├── auth/                           # Login/signup
│   │   ├── page.tsx
│   │   └── _components/
│   │       ├── login-form.tsx
│   │       └── signup-form.tsx
│   └── courts/
│       └── [id]/
│           └── page.tsx                # Public court view
│
└── (protected)/                        # Auth required for all children
    ├── (customer)/                     # Customer routes
    │   ├── layout.tsx                  # getSession() + Navbar + Footer
    │   ├── profile/
    │   │   └── page.tsx
    │   ├── bookings/
    │   │   └── page.tsx
    │   ├── checkout/
    │   │   └── page.tsx
    │   └── booking/
    │       └── confirmation/
    │           └── page.tsx
    │
    └── admin/                          # Admin routes
        ├── layout.tsx                  # getSession() + AdminSidebar + role check
        ├── courts/
        │   └── page.tsx
        ├── bookings/
        │   └── page.tsx
        └── availability/
            └── page.tsx
```

## Route Groups

| Group | Auth Check | UI Shell | Pages |
|-------|-----------|----------|-------|
| `(public)` | None | Navbar + Footer | home, auth, courts/[id] |
| `(protected)/(customer)` | `getSession()` required | Navbar + Footer | profile, bookings, checkout, booking/confirmation |
| `(protected)/admin` | `getSession()` + admin role | AdminSidebar | admin/* |

## Customer Layout

```tsx
// app/(protected)/(customer)/layout.tsx
import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default async function CustomerLayout({ children }) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
```

**Behavior:**
- Session null → redirect to home
- Session exists → render Navbar + Footer shell with children

## Admin Layout

```tsx
// app/(protected)/admin/layout.tsx
import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/admin-sidebar';

export default async function AdminLayout({ children }) {
  const session = await getSession();

  if (!session) {
    redirect('/');
  }

  // TODO: Add admin role check when roles are implemented
  // const isAdmin = session.user.role === 'ADMIN';
  // if (!isAdmin) redirect('/');

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <div className="flex-1 p-8 overflow-auto">{children}</div>
    </div>
  );
}
```

**Note:** Admin role check is a placeholder — implement when roles are added to the schema.

## Public Layout

```tsx
// app/(public)/layout.tsx
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
```

## Root Layout Changes

**Before:**
```tsx
// app/layout.tsx
import { AuthProvider } from '@/lib/auth-context';
import { getSession } from '@/lib/actions/auth-actions';

export default async function RootLayout({ children }) {
  const session = await getSession();

  return (
    <html>
      <body>
        <AuthProvider initialSession={session}>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
```

**After:**
```tsx
// app/layout.tsx
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Syne } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'CourtAccess - Book Sports Courts Online',
  description: 'Book sports courts online',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
```

## getSession Implementation

**Source:** `lib/actions/auth-actions.ts`

```ts
export async function getSession() {
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      return null;
    }
    return null;
  }
}
```

Returns `SessionResponse` or `null`:
```ts
type SessionResponse = {
  session: { id, createdAt, updatedAt, userId, expiresAt, token, ipAddress?, userAgent? };
  user: { id, createdAt, updatedAt, email, emailVerified, name, image? };
} | null;
```

## Navbar Conversion

**Before (client component):**
```tsx
'use client';
import { useAuth } from '@/lib/auth-context';
const { user, logout } = useAuth();
```

**After (server component):**
```tsx
// components/shared/navbar.tsx
import { getSession } from '@/lib/actions/auth-actions';
import Link from 'next/link';

export async function Navbar() {
  const session = await getSession();
  const user = session?.user ?? null;

  return (
    // Render nav links based on user
  );
}
```

## Components to Update

| File | Change |
|------|--------|
| `app/layout.tsx` | Remove `AuthProvider`, `getSession()` |
| `lib/auth-context.tsx` | Delete file |
| `components/shared/navbar.tsx` | Convert to server component using `getSession()` |
| `components/shared/booking-panel.tsx` | Use `getSession()` directly |
| `app/(main)/bookings/page.tsx` | Move to `(protected)/(customer)/bookings`, use `getSession()` |
| `app/(main)/checkout/page.tsx` | Move to `(protected)/(customer)/checkout`, use `getSession()` |
| `app/(main)/profile/page.tsx` | Move to `(protected)/(customer)/profile`, use `getSession()` |
| `app/(main)/booking/confirmation/page.tsx` | Move to `(protected)/(customer)/booking/confirmation` |

## Files to Delete

| File | Reason |
|------|--------|
| `lib/auth-context.tsx` | Replaced by server-side `getSession()` |

## Migration Steps

1. Create `app/(public)/layout.tsx` (from existing `(main)/layout.tsx`)
2. Create `app/(protected)/(customer)/layout.tsx` with auth check
3. Create `app/(protected)/admin/layout.tsx` with auth check
4. Move pages: `profile`, `bookings`, `checkout`, `booking/confirmation` → `(protected)/(customer)/`
5. Update `app/(protected)/admin/layout.tsx` with admin shell
6. Convert `Navbar` to server component
7. Update `app/layout.tsx` — remove `AuthProvider`
8. Update `booking-panel.tsx` and pages to use `getSession()` directly
9. Delete `lib/auth-context.tsx`
10. Rename `(main)` → `(public)` after moving pages out
11. Test auth flow: login, protected routes, logout, admin access
