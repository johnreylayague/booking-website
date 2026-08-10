# Cashier Flow Polish — Design

**Date:** 2026-08-10
**Status:** Draft
**Branch:** `20-auth-add-user-type-admincustomer-role`

---

## Overview

Six polish improvements to the public `/booking` cashier terminal: unify walk-ins
and registered customers under one `Profile` row, expand the customer search,
restore "back-to-search" navigation when canceling walk-in creation, allow
booking on in-use courts that still have free hours, and surface the booking
details as a labeled definition list.

### Source-of-truth decisions

1. **Walk-ins become Profile rows.** Drop `WalkInCustomer`; add `Profile.groupId`
   FK to `auth_group`. Group slug classifies the customer.
2. **Booking FK becomes `profileId`.** Drop `Booking.userId` and
   `Booking.walkInCustomerId`; add non-nullable `Booking.profileId`.
3. **In-use courts stay clickable** as long as they have free hours; a hint
   tells the cashier how many hours remain.
4. **Walk-in dialog Cancel returns to search.** X / backdrop closes both.

---

## 1. Schema changes (one migration, additive where possible)

### 1.1 `Profile` — make `userId` and `email` nullable

```prisma
model Profile {
  id            Int           @id @default(autoincrement())
  uuid          String        @unique @default(uuid())
  userId        String?       @unique   // was NOT NULL
  groupId       Int?                      // new
  fullName      String
  email         String?       @unique   // was NOT NULL
  phoneNumber   String?
  password      String?
  emailVerified DateTime?
  profileStatus ProfileStatus @default(ACTIVE)
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
  image         String?       @db.Text

  user  User?  @relation(fields: [userId], references: [id], onDelete: Cascade)
  group Group? @relation(fields: [groupId], references: [id], onDelete: SetNull)

  bookings Booking[]

  @@map("profile")
}
```

`userId` and `email` go nullable. MySQL/MariaDB unique indexes ignore NULLs by
default, so many walk-in rows with `email = NULL` coexist without conflict.

### 1.2 New `Profile.groupId` FK

```prisma
groupId Int?
group   Group? @relation(fields: [groupId], references: [id], onDelete: SetNull)
```

Add the inverse relation on `Group`:
```prisma
model Group {
  ...
  profiles Profile[]
  ...
}
```

### 1.3 `Booking` — replace two FKs with `profileId`

```prisma
model Booking {
  // drop userId (was String?), drop walkInCustomerId (was Int?)
  profileId String  // new, non-nullable (after backfill)

  profile Profile @relation(fields: [profileId], references: [uuid], onDelete: Restrict)
  ...
  @@index([profileId])
}
```

Replace the existing CHECK constraint
`(userId IS NOT NULL AND walkInCustomerId IS NULL) OR (userId IS NULL AND walkInCustomerId IS NOT NULL)`
with `(profileId IS NOT NULL)`.

### 1.4 Drop `WalkInCustomer`

Remove the model from `schema.prisma`. The migration drops the
`walk_in_customer` table and its FK from `booking`. Any orphaned walk-in rows
are lost (acceptable — dev data only).

### 1.5 Seed updates

Seed must ensure the `'walkins'` group exists (alongside `'customers'`):
```prisma
{ slug: 'walkins', name: 'Walk-ins', description: 'Walk-in customers' }
```

---

## 2. Server actions (`actions/cashier-booking-actions.ts`)

### 2.1 `searchCustomersForCashier` (modified)

```ts
prisma.profile.findMany({
  where: {
    group: { slug: { in: ['customers', 'walkins'] } },
    OR: [
      { fullName: { contains: parsed.data.q } },
      { phoneNumber: { contains: parsed.data.q } },
    ],
  },
  include: { group: { select: { slug: true } } },
  take: 10,
  orderBy: { fullName: 'asc' },
})
```

Return shape:
```ts
{
  items: Array<{
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    email: string | null;
    groupSlug: 'customers' | 'walkins';
  }>;
}
```

### 2.2 `createWalkInProfile` (new — replaces `createWalkInCustomer`)

```ts
export async function createWalkInProfile(input: {
  fullName: string;
  phoneNumber?: string;
}): Promise<
  | { type: 'SUCCESS'; profile: { uuid: string; fullName: string; phoneNumber: string | null } }
  | { type: 'VALIDATION'; message: string; errors: Record<string, string[]> }
  | { type: 'UNEXPECTED'; message: string }
> {
  // 1. Zod-validate input.
  // 2. Look up the 'walkins' group id.
  // 3. Insert Profile with userId=null, email=null, groupId=walkinsId.
  // 4. Return the new profile.uuid.
}
```

### 2.3 `createCashierBooking` (modified)

Input schema collapses two UUID fields into one:
```ts
{
  courtUuid, date, startTime, endTime, duration, idempotencyKey,
  profileId: string,                    // ← was: userUuid XOR walkInCustomerUuid
  paymentMethod, cashTendered?, paymentReference?,
}
```

Resolve path:
1. `tx.profile.findUnique({ where: { uuid: profileId }, select: { uuid } })`.
2. Store `profileId` directly on the Booking.

Drop the `userId` / `walkInCustomerId` branches entirely.

---

## 3. UI changes

### 3.1 Customer search dialog (`customer-search-dialog.tsx`)

- Render Profile rows from the new search action.
- For each row, when `groupSlug === 'walkins'`, show a small `[Walk-in]` badge
  next to the name.

### 3.2 Walk-in dialog (`walk-in-dialog.tsx`)

- Add `onCancel?: () => void` prop.
- Cancel button → call `onCancel()` instead of `handleOpenChange(false)`.
- X button and backdrop click → still call `onOpenChange(false)`.

### 3.3 Dashboard parent (`cashier-dashboard-client.tsx`)

- Pass a separate handler to `WalkInDialog.onCancel` that sets
  `dialogOpen = 'customer'` (reopens search dialog).
- Existing close path stays: `setDialogOpen(null)` → both dialogs close.

### 3.4 Court grid (`court-grid.tsx`)

- Drop `aria-disabled={!isAvailable}` and the
  `isAvailable && onSelectCourt(...)` gate on the click handler.
- Court is clickable iff `bookedHours.size + blockedHours.size < totalSlots`.
- When `status === 'in-use'` or `status === 'booked'`, append a small hint to
  the card: `N hrs free today`.
- Statuses `'maintenance'` (closed today) and `'booked'` (zero free hours)
  remain non-clickable.

### 3.5 Checkout card (`checkout-card.tsx`)

Replace `BookingDetails` with a 6-row definition list:
```
Court    : Court 1 - Main
Date     : Mon, Aug 10, 2026
Time     : 18:00 – 21:00
Duration : 3 hours
Rate/hr  : ₱400.00
Total    : ₱1,200.00
```

Empty state (no hours): all values render as `—`.

The Date row is populated from `snapshot.date` (the server-rendered `today`
string for the cashier terminal). It is not user-editable.

---

## 4. Testing

### 4.1 Update existing tests

- **Case 2** (walk-in happy path): unchanged flow; expect a Profile row to be
  created in the `walkins` group.
- **Case 5** (walk-in validation): unchanged; server action returns
  `VALIDATION` for empty fullName / bad phone.

### 4.2 New tests

- **Test A — walk-in appears in search:** create a walk-in via the dialog,
  reopen the search dialog, type the walk-in's name, expect to see the
  walk-in with the `[Walk-in]` badge.
- **Test B — Cancel returns to search:** open the customer dialog, click
  "Add Walk-in", in the walk-in dialog click Cancel; expect walk-in dialog
  hidden + search dialog still visible.

---

## 5. Out of Scope (explicit)

- Past-booking user lookup (`User.id` joined through `Booking.userId` — gone
  with the FK drop; the search no longer surfaces users who have booked but
  lack a Profile row).
- Profile self-service signup via the walk-in path (walk-in Profiles cannot
  become real users without an additional auth flow).
- Multi-booking per profile per slot (the new `Booking.profileId` is not
  unique — multiple bookings per profile in different ranges are allowed).

---

## 6. Documented divergences from existing function-author rules

None. This change preserves the `requireAuth()` skip (cashier is public),
the `ActionResult` discriminated union, and the cashier-specific
`UNAUTHORIZED` / `FORBIDDEN` skip already documented in
`actions/cashier-booking-actions.ts`.
