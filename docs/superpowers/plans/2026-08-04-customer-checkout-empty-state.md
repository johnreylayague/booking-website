# Customer Checkout Empty State — Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the silent `router.push("/")` redirect with a user-friendly empty state card when no `pendingBooking` exists in sessionStorage.

**Architecture:** Single-file change in a Next.js client component. State variable controls render — empty state card vs. payment form.

**Tech Stack:** Next.js App Router, React, shadcn/ui components, Lucide icons

---

## Task 1: Add Empty State to Checkout Page

**Files:**
- Modify: `app/(protected)/customer/checkout/page.tsx`

**Interfaces:**
- Consumes: `pendingBooking` state (existing), `sessionStorage.getItem("pendingBooking")` (existing)
- Produces: New empty state render branch alongside existing payment form

---

- [ ] **Step 1: Read the current checkout page**

Read `app/(protected)/customer/checkout/page.tsx` in full to understand the existing structure and imports.

---

- [ ] **Step 2: Identify the redirect block to replace**

Find this block (around lines 24-29):
```tsx
useEffect(() => {
  const stored = sessionStorage.getItem("pendingBooking");
  if (!stored) {
    router.push("/");
    return;
  }
  // ...
}, [router]);
```

And the conditional render that follows (around lines 60-66):
```tsx
if (!pendingBooking) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}
```

---

- [ ] **Step 3: Add Lucide icon import**

Add `CalendarX` to the existing Lucide import line:
```tsx
import { Loader2Icon, CreditCardIcon, CalendarX } from "lucide-react";
```

---

- [ ] **Step 4: Add Button import from shadcn/ui**

Verify `Button` is already imported — if not, add:
```tsx
import { Button } from "@/components/ui/button";
```

---

- [ ] **Step 5: Add `hasCheckedStorage` state and update useEffect**

Add a new state variable alongside `pendingBooking`:
```tsx
const [hasCheckedStorage, setHasCheckedStorage] = useState(false);
```

Update the useEffect to set it after checking:
```tsx
useEffect(() => {
  const stored = sessionStorage.getItem("pendingBooking");
  if (!stored) {
    setHasCheckedStorage(true);
    return;
  }
  const booking = JSON.parse(stored) as PendingBookingDTO;
  setPendingBooking(booking);
  setHasCheckedStorage(true);
}, [router]);
```

---

- [ ] **Step 6: Replace the conditional render**

Replace the loading-only render:
```tsx
if (!pendingBooking) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}
```

With a three-way conditional:
```tsx
if (!hasCheckedStorage) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}

if (!pendingBooking) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center gap-6 px-4">
      <div className="rounded-full bg-muted p-6">
        <CalendarX className="size-12 text-muted-foreground" />
      </div>
      <div className="text-center space-y-2">
        <h2 className="text-xl font-semibold">No Booking in Progress</h2>
        <p className="text-muted-foreground max-w-sm">
          You haven't selected a court and time yet. Browse available courts to start your booking.
        </p>
      </div>
      <Button onClick={() => router.push("/courts")} size="lg">
        Browse Courts
      </Button>
    </div>
  );
}
```

---

- [ ] **Step 7: Run dev server and verify**

Start the dev server:
```bash
npm run dev
```

Navigate to `/customer/checkout` in browser (without a pending booking in sessionStorage). Verify:
- No redirect to `/`
- Empty state card with CalendarX icon, heading, body text, and "Browse Courts" button appears
- Clicking "Browse Courts" navigates to `/courts`

---

- [ ] **Step 8: Commit**

```bash
git add app/(protected)/customer/checkout/page.tsx
git commit -m "feat(customer): show empty state instead of redirecting when no pending booking at /customer/checkout

Co-Authored-By: Claude <noreply@anthropic.com>"
```
