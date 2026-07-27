# Auth Architecture Migration: Server-Side Session with Route Groups

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace client-side `AuthProvider` context pattern with server-side session checking via `getSession()` in layout components. Route groups enforce auth at the layout level.

**Architecture:** Three route groups: `(public)` for unauthenticated routes, `(protected)/(customer)` for logged-in customers, and `(protected)/admin` for admin users. Each group has its own layout that enforces the appropriate auth checks. Navbar becomes a server component that fetches session directly.

**Tech Stack:** Next.js 16 App Router, better-auth, React Server Components

---

## File Structure

```
app/
├── (public)/                           # NEW: Public routes (no auth)
│   ├── layout.tsx                      # Navbar + Footer shell
│   ├── page.tsx                        # Home (moved from (main))
│   ├── auth/
│   │   ├── page.tsx                    # (moved from (main))
│   │   └── _components/
│   │       ├── login-form.tsx          # (moved from (main))
│   │       └── signup-form.tsx         # (moved from (main))
│   └── courts/
│       └── [id]/
│           └── page.tsx                # (moved from (main))
│
├── (protected)/                        # NEW: Protected routes
│   ├── (customer)/                     # Customer auth required
│   │   ├── layout.tsx                  # getSession() + Navbar + Footer
│   │   ├── profile/
│   │   │   └── page.tsx               # (moved from (main))
│   │   ├── bookings/
│   │   │   └── page.tsx               # (moved from (main))
│   │   ├── checkout/
│   │   │   └── page.tsx               # (moved from (main))
│   │   └── booking/
│   │       └── confirmation/
│   │           └── page.tsx           # (moved from (main))
│   │
│   └── admin/                          # Admin auth + role required (from app/admin/)
│       ├── layout.tsx                  # getSession() + AdminSidebar + role check
│       ├── page.tsx
│       ├── courts/
│       │   └── page.tsx
│       ├── bookings/
│       │   └── page.tsx
│       └── availability/
│           └── page.tsx
│
├── (main)/                             # OLD: To be deleted after migration
│   └── ... (all pages moved above)
│
├── layout.tsx                          # MODIFIED: Remove AuthProvider
└── admin/                              # OLD: To be removed after migration
    └── ... (all pages moved to (protected)/admin)
```

**Files to DELETE after migration:**
- `lib/auth-context.tsx` — replaced by server-side `getSession()`
- `app/(main)/` — all contents moved to `(public)/` or `(protected)/(customer)/`
- `app/admin/` — all contents moved to `(protected)/admin/`

---

## Task 1: Create Public Route Group Layout

**Files:**
- Create: `app/(public)/layout.tsx`

- [ ] **Step 1: Create `app/(public)` directory and layout**

Create the file `app/(public)/layout.tsx`:

```tsx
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

- [ ] **Step 2: Commit**

```bash
git add app/(public)/layout.tsx
git commit -m "feat(auth): create (public) route group layout"
```

---

## Task 2: Create Customer Protected Route Group Layout

**Files:**
- Create: `app/(protected)/(customer)/layout.tsx`

- [ ] **Step 1: Create `app/(protected)/(customer)` directory and layout**

Create the file `app/(protected)/(customer)/layout.tsx`:

```tsx
import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/shared/navbar';
import { Footer } from '@/components/shared/footer';

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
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

- [ ] **Step 2: Commit**

```bash
git add app/(protected)/(customer)/layout.tsx
git commit -m "feat(auth): create (protected)/(customer) route group with getSession check"
```

---

## Task 3: Create Admin Protected Route Group Layout

**Files:**
- Create: `app/(protected)/admin/layout.tsx`

- [ ] **Step 1: Create `app/(protected)/admin` directory and layout**

Create the file `app/(protected)/admin/layout.tsx`:

```tsx
import { getSession } from '@/lib/actions/auth-actions';
import { redirect } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/admin-sidebar';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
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

- [ ] **Step 2: Commit**

```bash
git add app/(protected)/admin/layout.tsx
git commit -m "feat(auth): create (protected)/admin route group with getSession check"
```

---

## Task 4: Move Public Pages to (public) Route Group

**Files:**
- Create: `app/(public)/page.tsx` (from `app/(main)/page.tsx`)
- Create: `app/(public)/auth/page.tsx` (from `app/(main)/auth/page.tsx`)
- Create: `app/(public)/auth/_components/login-form.tsx` (from `app/(main)/auth/_components/login-form.tsx`)
- Create: `app/(public)/auth/_components/signup-form.tsx` (from `app/(main)/auth/_components/signup-form.tsx`)
- Create: `app/(public)/courts/[id]/page.tsx` (from `app/(main)/courts/[id]/page.tsx`)

- [ ] **Step 1: Copy home page to (public)**

Create `app/(public)/page.tsx` with the exact content from `app/(main)/page.tsx`.

- [ ] **Step 2: Copy auth page and components to (public)**

Create `app/(public)/auth/page.tsx`, `app/(public)/auth/_components/login-form.tsx`, and `app/(public)/auth/_components/signup-form.tsx` with exact content from `app/(main)/auth/`.

- [ ] **Step 3: Copy courts detail page to (public)**

Create `app/(public)/courts/[id]/page.tsx` with exact content from `app/(main)/courts/[id]/page.tsx`.

- [ ] **Step 4: Commit**

```bash
git add app/(public)/
git commit -m "feat(routing): move public pages to (public) route group"
```

---

## Task 5: Move Customer Pages to (protected)/(customer)

**Files:**
- Create: `app/(protected)/(customer)/profile/page.tsx` (from `app/(main)/profile/page.tsx`)
- Create: `app/(protected)/(customer)/profile/_components/profile-form.tsx` (from `app/(main)/profile/_components/profile-form.tsx`)
- Create: `app/(protected)/(customer)/bookings/page.tsx` (from `app/(main)/bookings/page.tsx`)
- Create: `app/(protected)/(customer)/checkout/page.tsx` (from `app/(main)/checkout/page.tsx`)
- Create: `app/(protected)/(customer)/booking/confirmation/page.tsx` (from `app/(main)/booking/confirmation/page.tsx`)

- [ ] **Step 1: Copy profile page and form to (protected)/(customer)**

Create `app/(protected)/(customer)/profile/page.tsx` and `app/(protected)/(customer)/profile/_components/profile-form.tsx` with exact content from `app/(main)/profile/`.

- [ ] **Step 2: Copy bookings page to (protected)/(customer)**

Create `app/(protected)/(customer)/bookings/page.tsx` with exact content from `app/(main)/bookings/page.tsx`.

- [ ] **Step 3: Copy checkout page to (protected)/(customer)**

Create `app/(protected)/(customer)/checkout/page.tsx` with exact content from `app/(main)/checkout/page.tsx`.

- [ ] **Step 4: Copy booking confirmation page to (protected)/(customer)**

Create `app/(protected)/(customer)/booking/confirmation/page.tsx` with exact content from `app/(main)/booking/confirmation/page.tsx`.

- [ ] **Step 5: Commit**

```bash
git add app/(protected)/(customer)/
git commit -m "feat(routing): move customer pages to (protected)/(customer) route group"
```

---

## Task 6: Move Admin Pages to (protected)/admin

**Files:**
- Create: `app/(protected)/admin/page.tsx` (from `app/admin/page.tsx`)
- Create: `app/(protected)/admin/courts/page.tsx` (from `app/admin/courts/page.tsx`)
- Create: `app/(protected)/admin/courts/_components/*` (from `app/admin/courts/_components/*`)
- Create: `app/(protected)/admin/bookings/page.tsx` (from `app/admin/bookings/page.tsx`)
- Create: `app/(protected)/admin/availability/page.tsx` (from `app/admin/availability/page.tsx`)
- Create: `app/(protected)/admin/error.tsx` (from `app/admin/error.tsx`)
- Create: `app/(protected)/admin/courts/loading.tsx` (from `app/admin/courts/loading.tsx`)

- [ ] **Step 1: Copy all admin pages and components to (protected)/admin**

Copy all files from `app/admin/` to `app/(protected)/admin/` maintaining directory structure.

- [ ] **Step 2: Commit**

```bash
git add app/(protected)/admin/
git commit -m "feat(routing): move admin pages to (protected)/admin route group"
```

---

## Task 7: Convert Navbar to Server Component

**Files:**
- Modify: `components/shared/navbar.tsx`

The Navbar currently uses `useAuth()` from `auth-context`. Convert it to a server component that calls `getSession()` directly.

- [ ] **Step 1: Convert Navbar to server component**

Replace the content of `components/shared/navbar.tsx` with:

```tsx
import Link from 'next/link';
import { getSession } from '@/lib/actions/auth-actions';
import { logout } from '@/lib/actions/auth-actions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, UserIcon, MenuIcon, XIcon } from 'lucide-react';
import { useState } from 'react';

export async function Navbar() {
  const session = await getSession();
  const user = session?.user ?? null;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

        <button
          className="md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <XIcon /> : <MenuIcon />}
        </button>
      </div>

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
                <form action={logout}>
                  <Button variant="outline" type="submit">
                    Logout
                  </Button>
                </form>
              </>
            ) : (
              <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/shared/navbar.tsx
git commit -m "feat(auth): convert Navbar to server component using getSession()"
```

---

## Task 8: Update Root Layout to Remove AuthProvider

**Files:**
- Modify: `app/layout.tsx`

- [ ] **Step 1: Remove AuthProvider from root layout**

Replace the content of `app/layout.tsx` with:

```tsx
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Syne } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${syne.variable} h-full antialiased`}
    >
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

- [ ] **Step 2: Commit**

```bash
git add app/layout.tsx
git commit -m "feat(auth): remove AuthProvider from root layout"
```

---

## Task 9: Delete auth-context and Old Route Groups

**Files:**
- Delete: `lib/auth-context.tsx`
- Delete: `app/(main)/` directory (all contents)
- Delete: `app/admin/` directory (all contents)

- [ ] **Step 1: Delete auth-context.tsx**

```bash
rm lib/auth-context.tsx
```

- [ ] **Step 2: Delete old (main) directory**

```bash
rm -rf app/\(main\)/
```

- [ ] **Step 3: Delete old admin directory**

```bash
rm -rf app/admin/
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(auth): remove legacy auth-context and old route groups"
```

---

## Task 10: Update booking-panel.tsx to Use Server Session

**Files:**
- Modify: `components/shared/booking-panel.tsx`

The `BookingPanel` is a client component that uses `useAuth()`. Since layouts now enforce auth, we can simplify this component to always assume the user is authenticated (the protected layout will redirect if not).

- [ ] **Step 1: Update BookingPanel to remove useAuth dependency**

Replace the content of `components/shared/booking-panel.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Court, TimeSlot, PendingBooking } from "@/lib/types";
import { generateTimeSlots } from "@/lib/mock-data";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";

interface BookingPanelProps {
  court: Court;
}

export function BookingPanel({ court }: BookingPanelProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    if (date) {
      const generatedSlots = generateTimeSlots(court.id, date);
      setSlots(generatedSlots);
    } else {
      setSlots([]);
    }
  };

  const handleSlotSelect = (slot: TimeSlot) => {
    if (slot.available) {
      setSelectedSlot(slot);
    }
  };

  const subtotal = selectedSlot ? court.pricePerHour : 0;
  const convenienceFee = Math.round(subtotal * 0.05);
  const total = subtotal + convenienceFee;

  const handleBookNow = () => {
    if (!selectedDate || !selectedSlot) return;

    const pendingBooking: PendingBooking = {
      courtId: court.id,
      date: format(selectedDate, "yyyy-MM-dd"),
      startTime: selectedSlot.time,
      endTime: `${(parseInt(selectedSlot.time.split(":")[0]) + 1).toString().padStart(2, "0")}:00`,
      duration: 1,
      subtotal,
      convenienceFee,
      total,
    };

    sessionStorage.setItem("pendingBooking", JSON.stringify(pendingBooking));
    router.push("/checkout");
  };

  const pastDate = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  return (
    <Card className="sticky top-20">
      <CardHeader>
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-2xl font-bold">
            ₱{court.pricePerHour.toLocaleString()}
          </span>
          <span className="text-muted-foreground">/hour</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={handleDateSelect}
          disabled={pastDate}
          className="w-full"
        />

        {selectedDate && slots.length > 0 && (
          <>
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Available Time Slots</h4>
              <div className="grid grid-cols-3 gap-2">
                {slots.map((slot) => (
                  <Button
                    key={slot.time}
                    variant={selectedSlot?.time === slot.time ? "default" : "outline"}
                    size="sm"
                    disabled={!slot.available}
                    className={!slot.available ? "opacity-50" : ""}
                    onClick={() => handleSlotSelect(slot)}
                  >
                    {slot.time}
                  </Button>
                ))}
              </div>
            </div>

            {selectedSlot && (
              <>
                <Separator />
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date</span>
                    <span>{format(selectedDate, "MMM d, yyyy")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Time</span>
                    <span>
                      {selectedSlot.time} -{" "}
                      {`${(parseInt(selectedSlot.time.split(":")[0]) + 1).toString().padStart(2, "0")}:00`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>₱{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Convenience Fee (5%)</span>
                    <span>₱{convenienceFee.toLocaleString()}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-semibold">
                    <span>Total</span>
                    <span>₱{total.toLocaleString()}</span>
                  </div>
                </div>
                <Button className="w-full" onClick={handleBookNow}>
                  Book Now
                </Button>
              </>
            )}
          </>
        )}

        {selectedDate && slots.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No available slots for this date.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add components/shared/booking-panel.tsx
git commit -m "feat(auth): remove useAuth dependency from BookingPanel"
```

---

## Task 11: Update Checkout Page to Remove useAuth

**Files:**
- Modify: `app/(protected)/(customer)/checkout/page.tsx`

The checkout page currently uses `useAuth()` to check if user is logged in. Since the layout now enforces auth, we can remove this check.

- [ ] **Step 1: Update checkout page to remove auth check**

Update `app/(protected)/(customer)/checkout/page.tsx` to remove the `useAuth()` import and the auth-related redirect logic. The page should still be a client component for the payment form, but no longer needs auth checking (handled by layout).

The key changes:
1. Remove `useAuth` import and destructuring
2. Remove `authLoading` state and check
3. Remove the `if (!user) router.push(...)` check
4. Remove `authLoading` from the useEffect dependency array

- [ ] **Step 2: Commit**

```bash
git add app/(protected)/(customer)/checkout/page.tsx
git commit -m "feat(auth): remove useAuth from checkout page (auth handled by layout)"
```

---

## Task 12: Update Bookings Page to Remove useAuth

**Files:**
- Modify: `app/(protected)/(customer)/bookings/page.tsx`

- [ ] **Step 1: Update bookings page to remove useAuth dependency**

Update `app/(protected)/(customer)/bookings/page.tsx` to remove `useAuth` import and `user` usage. Since the layout enforces auth, the user is always authenticated. For now, use a hardcoded `userId` or fetch from session (but `userId` for mock data filtering should be passed differently).

The key change: Remove `const { user } = useAuth();` and use `const userId = user?.id || "u1";` — but since we know the layout guarantees auth, we should get the actual userId from the session.

Note: For this migration, you may keep the mock data behavior but the auth flow is now enforced at the layout level.

- [ ] **Step 2: Commit**

```bash
git add app/(protected)/(customer)/bookings/page.tsx
git commit -m "feat(auth): remove useAuth from bookings page (auth handled by layout)"
```

---

## Task 13: Test Auth Flow End-to-End

**Files:**
- Test: All auth flows

- [ ] **Step 1: Run dev server**

```bash
npm run dev
```

- [ ] **Step 2: Test public routes (no auth required)**

1. Navigate to http://localhost:3000 — home page should load
2. Navigate to http://localhost:3000/courts/any-id — court detail should load
3. Navigate to http://localhost:3000/auth — auth page should load

- [ ] **Step 3: Test protected routes redirect**

1. Clear session/cookies
2. Navigate to http://localhost:3000/profile — should redirect to home (/)
3. Navigate to http://localhost:3000/bookings — should redirect to home (/)
4. Navigate to http://localhost:3000/checkout — should redirect to home (/)

- [ ] **Step 4: Test admin routes redirect**

1. Clear session/cookies
2. Navigate to http://localhost:3000/admin — should redirect to home (/)
3. Navigate to http://localhost:3000/admin/courts — should redirect to home (/)

- [ ] **Step 5: Test login flow**

1. Navigate to http://localhost:3000/auth
2. Login with valid credentials
3. Should redirect to home (/)
4. Navbar should show user name and Logout button

- [ ] **Step 6: Test protected routes after login**

1. While logged in
2. Navigate to http://localhost:3000/profile — should show profile page
3. Navigate to http://localhost:3000/bookings — should show bookings page
4. Navigate to http://localhost:3000/checkout — should show checkout page

- [ ] **Step 7: Test logout**

1. Click Logout button in navbar
2. Should redirect to home (/)
3. Navbar should show Sign In button

---

## Verification Checklist

After all tasks complete, verify:

- [ ] `app/(public)/` route group exists with home, auth, courts pages
- [ ] `app/(protected)/(customer)/` route group exists with auth check
- [ ] `app/(protected)/admin/` route group exists with auth check
- [ ] `lib/auth-context.tsx` is deleted
- [ ] `app/(main)/` directory is deleted
- [ ] `app/admin/` directory is deleted
- [ ] `app/layout.tsx` does not import AuthProvider
- [ ] Navbar is a server component with `async` and `getSession()`
- [ ] BookingPanel no longer imports `useAuth`
- [ ] Checkout page no longer imports `useAuth`
- [ ] Bookings page no longer imports `useAuth`
- [ ] All routes work correctly with auth flow
