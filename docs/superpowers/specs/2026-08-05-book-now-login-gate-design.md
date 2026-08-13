# Book Now Login Gate — Design Spec

## Problem

On `app\(public)\courts\[id]\page.tsx`, the "Book Now" button opens the booking modal for all users, including guests. Booking should require authentication.

## Goal

- Intercept "Book Now" click for unauthenticated users.
- Show an `AlertDialog` with a "Log In" button that redirects to `/auth/customer?tab=login`.
- Preserve existing booking flow for authenticated users.

## Approach

**Inline auth check in `BookingPanelClient`** — no new files, minimal changes.

---

## Where

`components/shared/booking-panel-client.tsx`

---

## Changes

### 1. Add imports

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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useRouter } from 'next/navigation';
```

### 2. Add state and hooks

Inside `BookingPanelClient`:

```tsx
const { data: session } = useSession();
const router = useRouter();
const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
```

### 3. Replace DialogTrigger with auth-gated handler

**Before:**
```tsx
<DialogTrigger render={<Button className="w-full">Book Now</Button>} />
```

**After:**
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

### 4. Add LoginRequired AlertDialog

After the existing `Dialog` (inside the JSX return, alongside it):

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
      <AlertDialogAction onClick={() => router.push('/auth/customer?tab=login')}>
        Log In
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

---

## Auth Flow

```
[Book Now clicked]
  └─ session?.user exists?
       ├─ Yes → setModalOpen(true) [existing checkout/confirmation flow]
       └─ No  → setLoginRequiredOpen(true) [AlertDialog appears]
            └─ "Log In" clicked → router.push('/auth/customer/login')
            └─ "Cancel" clicked → AlertDialog closes, no action
```

---

## Files Changed

| File | Change |
|------|--------|
| `components/shared/booking-panel-client.tsx` | Inline auth gate + AlertDialog |

**No new files created.**

---

## Verification

- Guest clicks "Book Now" → `AlertDialog` appears with "Login Required" message
- Guest clicks "Log In" → redirected to `/auth/customer/login`
- Guest clicks "Cancel" → modal closes, no navigation
- Authenticated user clicks "Book Now" → booking modal opens as before
- Existing checkout/confirmation flow unchanged
