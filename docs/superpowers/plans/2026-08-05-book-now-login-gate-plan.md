# Book Now Login Gate — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an auth gate to the "Book Now" button so guests see a login-required modal instead of the booking modal.

**Architecture:** Inline auth check in `BookingPanelClient` using `useSession` from `better-auth/react`. No new files. One file modified.

**Tech Stack:** Next.js, better-auth, shadcn AlertDialog, React useState

## Files

- Modify: `components/shared/booking-panel-client.tsx`

---

### Task 1: Add auth gate and login-required AlertDialog to BookingPanelClient

**Files:**
- Modify: `components/shared/booking-panel-client.tsx`

**Interfaces:**
- Consumes: `useSession` from `better-auth/react`, `AlertDialog*` from `@/components/ui/alert-dialog`, `useRouter` from `next/navigation`
- Produces: `loginRequiredOpen` state, `AlertDialog` rendered alongside existing `Dialog`

---

- [ ] **Step 1: Add imports**

At the top of the file, add these imports after the existing import lines:

```tsx
import { useSession } from 'better-auth/react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useRouter } from 'next/navigation';
```

- [ ] **Step 2: Add hooks inside `BookingPanelClient`**

After the existing `useState` and `useRef` declarations (line ~42), add:

```tsx
const { data: session } = useSession();
const router = useRouter();
const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
```

- [ ] **Step 3: Replace DialogTrigger with auth-gated handler**

Find this block (~line 378):

```tsx
<DialogTrigger render={<Button className="w-full">Book Now</Button>} />
```

Replace with:

```tsx
<DialogTrigger
  render={
    <Button
      className="w-full"
      onClick={() => {
        if (session?.user) {
          setModalOpen(true);
        } else {
          setLoginRequiredOpen(true);
        }
      }}
    >
      Book Now
    </Button>
  }
/>
```

- [ ] **Step 4: Add LoginRequired AlertDialog**

After the closing `</Dialog>` tag of the booking modal (line ~388), add the AlertDialog:

```tsx
<AlertDialog
  open={loginRequiredOpen}
  onOpenChange={setLoginRequiredOpen}
>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Login Required</AlertDialogTitle>
      <AlertDialogDescription>
        Please log in to book a court.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel onClick={() => setLoginRequiredOpen(false)}>
        Cancel
      </AlertDialogCancel>
      <AlertDialogAction onClick={() => router.push('/auth/customer/login')}>
        Log In
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

- [ ] **Step 5: Verify implementation**

- Run `npm run typecheck` — no errors
- Run `npm run lint` — no errors
- Check `mcp__next-devtools__nextjs_index` for any runtime errors

- [ ] **Step 6: Manual verification**

1. As a **guest** (logged out), visit `/courts/<any-court-id>`:
   - Select a date and time slot
   - Click "Book Now" → `AlertDialog` appears with "Login Required" message
   - Click "Cancel" → dialog closes
   - Click "Log In" → redirected to `/auth/customer/login`

2. As a **logged-in customer**, visit `/courts/<any-court-id>`:
   - Select a date and time slot
   - Click "Book Now" → booking modal opens as before (no change)

---

## Summary

| Step | Action |
|------|--------|
| 1 | Add 3 import groups: `useSession`, `AlertDialog*`, `useRouter` |
| 2 | Add `useSession()`, `useRouter`, `loginRequiredOpen` state |
| 3 | Replace `DialogTrigger` with auth-gated `onClick` handler |
| 4 | Add `AlertDialog` for login-required prompt |
| 5 | Type check + lint |
| 6 | Manual browser test (guest + logged-in user) |
