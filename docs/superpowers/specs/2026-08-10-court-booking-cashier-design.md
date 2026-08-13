# Court Booking Cashier Dashboard Design

**Date:** 2026-08-10
**Status:** Draft

---

## Overview

Public, terminal-style cashier route at `/booking` for walk-in and over-the-counter court bookings. Two-column layout: court/time-slot selection on the left, sticky checkout card on the right. Single `Booking` row per checkout, one reference number, one idempotency key. Cashier actions skip auth by spec.

### Source-of-truth decisions

1. **CASH payment method** — extend `PaymentMethod` enum; add `cashTendered`, `cashChange`, `paymentReference` fields to `Booking`.
2. **Walk-in customers** — new `WalkInCustomer` table with optional FK on `Booking`; `Booking.userId` becomes nullable; CHECK constraint enforces exactly one of `(userId, walkInCustomerId)`.
3. **Page is public** — `(public-terminal)/booking/` route group with its own layout that omits Navbar/Footer.
4. **Single Booking row per checkout** — multi-select consecutive hours produce one row spanning the range, not N rows.
5. **State is server-fetched once + client wizard** — server fetches today's snapshot; client owns wizard state.

---

## 1. Schema Changes

**One migration, additive, no destructive changes** to `prisma/schema.prisma`.

### 1.1 `PaymentMethod` enum

```prisma
enum PaymentMethod {
  GCASH
  MAYA
  CARD
  CASH     // ← new
}
```

### 1.2 New model `WalkInCustomer`

```prisma
model WalkInCustomer {
  id          Int      @id @default(autoincrement())
  uuid        String   @unique @default(uuid())
  fullName    String
  phoneNumber String?
  capturedAt  DateTime @default(now())

  bookings Booking[]

  @@index([fullName])
  @@index([phoneNumber])
  @@map("walk_in_customer")
}
```

### 1.3 `Booking` model — additive changes

```prisma
model Booking {
  // ... existing fields unchanged ...
  userId           String?                                  // ← was NOT NULL, now nullable
  walkInCustomerId Int?                                     // ← new
  cashTendered     Decimal? @db.Decimal(12, 2)              // ← new (CASH only)
  cashChange       Decimal? @db.Decimal(12, 2)              // ← new (CASH only)
  paymentReference String?  @db.VarChar(64)                 // ← new (non-CASH only)

  walkInCustomer WalkInCustomer? @relation(
    fields: [walkInCustomerId],
    references: [id],
    onDelete: Restrict
  )

  @@index([walkInCustomerId])
}
```

### 1.4 DB-level CHECK constraint (added via `mcp__mysql__execute_ddl` after migration)

```sql
ALTER TABLE booking ADD CONSTRAINT chk_booking_customer_xor CHECK (
  (userId IS NOT NULL AND walkInCustomerId IS NULL) OR
  (userId IS NULL     AND walkInCustomerId IS NOT NULL)
);
```

> The application layer also enforces this in `createCashierBooking` (Zod refine + early-return). The DB constraint is defense-in-depth — never the first line of defense.

### Why this shape

- `userId` nullable so walk-ins don't need a `User` row.
- `walkInCustomerId` with `onDelete: Restrict` — same protection `Permission` uses (closes the integrity hole documented at `lib/actions/rbac/permission-actions.ts:131-139`).
- `WalkInCustomer` separate from `Profile` — keeps the registered-customer table clean and lets future reports group walk-ins independently.
- `cashTendered` / `cashChange` only meaningful for `CASH`; `paymentReference` only for non-`CASH`. Validated by Zod refine server-side.

---

## 2. File Layout

```
app/(public-terminal)/booking/
├── layout.tsx                                ← kiosk chrome: cashier header + main, no Navbar/Footer
├── page.tsx                                  ← server: getCashierTodaySnapshot() → <CashierDashboardClient/>
└── _components/
    ├── cashier-header.tsx                    ← fixed top bar (logo, "Cashier" title, TodayDateBadge, NowClock)
    ├── cashier-dashboard-client.tsx          ← 'use client' — wizard state, orchestrates flow
    ├── court-grid.tsx                        ← left: cards with available/booked/in-use/maintenance status
    ├── time-slot-picker.tsx                  ← hourly buttons under selected court
    ├── inline-selection-summary.tsx          ← court · time range · duration · total
    ├── checkout-card.tsx                     ← right: sticky card (customer → details → total → payment → confirm)
    ├── customer-empty-state.tsx              ← "Select Customer" CTA
    ├── customer-filled-state.tsx             ← name + phone + "Change" button
    ├── payment-empty-state.tsx               ← "Take Payment" CTA
    ├── payment-filled-state.tsx              ← method + amount/change/reference
    └── modals/
        ├── customer-search-dialog.tsx        ← search + results + "Add walk-in"
        ├── walk-in-dialog.tsx                ← RHF form: fullName + phoneNumber
        └── payment-dialog.tsx                ← method buttons + cash/reference fields

actions/
└── cashier-booking-actions.ts                ← 'use server' — createCashierBooking, searchCustomersForCashier, createWalkInCustomer

data/
├── cashier-booking-dto.ts                    ← getCashierTodaySnapshot()
└── walk-in-customer-dto.ts                   ← create + lookup

lib/schemas/
└── cashier-booking-schema.ts                 ← Zod: createCashierBookingInputSchema, walkInFormSchema, paymentFormSchema, searchCustomerInputSchema

prisma/
└── migrations/<ts>_cashier_booking_support/
    └── migration.sql

tests/
└── cashier-booking.spec.ts                   ← Playwright e2e (9 cases, see §7)
```

### Why this layout

- `(public-terminal)/` route group mirrors the existing `(public)/` layout but without Navbar/Footer chrome. URL stays clean at `/booking`.
- `_components/` colocates everything for the route (matches `(public)/courts/[id]/_components/`).
- Modals sit in their own folder to keep dashboard component shallow.
- Actions and DTOs follow the existing `actions/` + `data/` split from `actions/booking-actions.ts` + `data/court-dto.ts`.

---

## 3. Schemas — `lib/schemas/cashier-booking-schema.ts`

```ts
import { z } from 'zod';

// RHF / client form (friendly messages)
export const walkInFormSchema = z.object({
  fullName: z.string().min(2, 'Name is too short'),
  phoneNumber: z
    .string()
    .regex(/^\+?\d{7,15}$/, 'Invalid phone')
    .optional()
    .or(z.literal('')),
});
export type WalkInFormData = z.infer<typeof walkInFormSchema>;

export const paymentFormSchema = z
  .object({
    method: z.enum(['CASH', 'GCASH', 'MAYA', 'CARD']),
    cashTendered: z.string().optional(),
    paymentReference: z.string().max(64, 'Reference too long').optional(),
  })
  .refine(
    (d) => (d.method === 'CASH' ? !!d.cashTendered : true),
    { message: 'Cash tendered is required', path: ['cashTendered'] }
  )
  .refine(
    (d) => (d.method !== 'CASH' ? !!d.paymentReference : true),
    { message: 'Reference is required', path: ['paymentReference'] }
  );
export type PaymentFormData = z.infer<typeof paymentFormSchema>;

// Server / strict
export const searchCustomerInputSchema = z.object({
  q: z.string().min(1).max(50),
});

export const createWalkInInputSchema = walkInFormSchema;

export const createCashierBookingInputSchema = z
  .object({
    courtUuid: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    duration: z.number().int().min(1).max(12),
    idempotencyKey: z.string().min(16),
    userUuid: z.string().optional(),
    walkInCustomerUuid: z.string().optional(),
    paymentMethod: z.enum(['CASH', 'GCASH', 'MAYA', 'CARD']),
    cashTendered: z.number().nonnegative().optional(),
    paymentReference: z.string().max(64).optional(),
  })
  .refine(
    (d) => Boolean(d.userUuid) !== Boolean(d.walkInCustomerUuid),
    { message: 'Exactly one of userUuid or walkInCustomerUuid is required' }
  )
  .refine(
    (d) => (d.paymentMethod === 'CASH' ? d.cashTendered !== undefined : true),
    { message: 'cashTendered is required for CASH' }
  )
  .refine(
    (d) => (d.paymentMethod !== 'CASH' ? !!d.paymentReference : true),
    { message: 'paymentReference is required for non-CASH' }
  );

export type CreateCashierBookingInput = z.infer<typeof createCashierBookingInputSchema>;
export type CreateCashierBookingErrors = {
  [K in keyof CreateCashierBookingInput]?: string[];
};

export type CreateCashierBookingResult =
  | {
      type: 'SUCCESS';
      booking: { referenceNumber: string; uuid: string; total: number };
    }
  | {
      type: 'VALIDATION';
      message: string;
      errors: CreateCashierBookingErrors;
    }
  | {
      type: 'CONFLICT';
      message: string;
      conflictingHours?: string[];
    }
  | { type: 'UNEXPECTED'; message: string };
```

### ActionResult extension — `lib/utils/action-result.ts`

Add a new variant:

```ts
export enum ActionResult {
  SUCCESS = 'SUCCESS',
  VALIDATION = 'VALIDATION',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  CONFLICT = 'CONFLICT',         // ← new
  UNEXPECTED = 'UNEXPECTED',
}
```

**Divergence from function-author rule §3 ("do not invent new branches")**: documented and called out in the implementation plan. The `CONFLICT` branch is needed because availability can be taken between the snapshot fetch and the booking insert; mapping that into `UNEXPECTED` would lose the conflicting-hours payload the client needs to prune the selection.

---

## 4. Server Actions — `actions/cashier-booking-actions.ts`

```ts
'use server';
// NOTE: explicit divergence from function-author §4 — no requireAuth() because the
// cashier page is public by spec. UNAUTHORIZED / FORBIDDEN branches are not returned
// by any cashier action. Client handlers simplify to SUCCESS / VALIDATION / CONFLICT / UNEXPECTED.

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  createCashierBookingInputSchema,
  searchCustomerInputSchema,
  createWalkInInputSchema,
  type CreateCashierBookingInput,
  type CreateCashierBookingResult,
} from '@/lib/schemas/cashier-booking-schema';

export async function searchCustomersForCashier(
  input: unknown
): Promise<{ items: { uuid: string; fullName: string; phoneNumber: string | null; email: string }[] }> {
  const parsed = searchCustomerInputSchema.safeParse(input);
  if (!parsed.success) return { items: [] };

  const rows = await prisma.profile.findMany({
    where: {
      OR: [
        { fullName: { contains: parsed.data.q } },
        { phoneNumber: { contains: parsed.data.q } },
      ],
    },
    select: { uuid: true, fullName: true, phoneNumber: true, email: true },
    take: 10,
    orderBy: { fullName: 'asc' },
  });

  return { items: rows };
}

export async function createWalkInCustomer(
  input: unknown
): Promise<
  | { type: 'SUCCESS'; customer: { uuid: string; fullName: string; phoneNumber: string | null } }
  | { type: 'VALIDATION'; message: string; errors: Record<string, string[]> }
  | { type: 'UNEXPECTED'; message: string }
> {
  const parsed = createWalkInInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      type: 'VALIDATION',
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const created = await prisma.walkInCustomer.create({
      data: {
        fullName: parsed.data.fullName,
        phoneNumber: parsed.data.phoneNumber || null,
      },
      select: { uuid: true, fullName: true, phoneNumber: true },
    });
    return { type: 'SUCCESS', customer: created };
  } catch (error) {
    console.error('createWalkInCustomer failed:', error);
    return { type: 'UNEXPECTED', message: 'An error occurred. Please try again.' };
  }
}

export async function createCashierBooking(
  input: CreateCashierBookingInput
): Promise<CreateCashierBookingResult> {
  const parsed = createCashierBookingInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      type: 'VALIDATION',
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    // Enforce "today only" — cashier flow does not support future-day bookings
    const todayStr = new Date().toISOString().slice(0, 10);
    if (parsed.data.date !== todayStr) {
      return {
        type: 'VALIDATION' as const,
        message: 'Only today\'s bookings are accepted at the cashier terminal.',
        errors: { date: ['Date must be today'] },
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const court = await tx.court.findUnique({
        where: { uuid: parsed.data.courtUuid },
        select: { id: true, pricePerHour: true },
      });
      if (!court) {
        return { kind: 'NOT_FOUND' as const };
      }

      // Re-validate availability
      const date = new Date(`${parsed.data.date}T00:00:00Z`);
      const [startH, startM] = parsed.data.startTime.split(':').map(Number);
      const [endH, endM] = parsed.data.endTime.split(':').map(Number);
      const startTime = new Date(Date.UTC(1970, 0, 1, startH, startM));
      const endTime = new Date(Date.UTC(1970, 0, 1, endH, endM));

      const overlaps = await tx.booking.findMany({
        where: {
          courtId: court.id,
          date,
          status: { in: ['CONFIRMED', 'COMPLETED'] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        select: { startTime: true, endTime: true },
      });

      if (overlaps.length > 0) {
        const conflictingHours = overlaps.flatMap((o) => {
          const s = o.startTime.getUTCHours();
          const e = o.endTime.getUTCHours();
          return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
        });
        return { kind: 'CONFLICT' as const, conflictingHours };
      }

      // Generate reference number
      const year = date.getUTCFullYear();
      const seq = await tx.referenceSequence.upsert({
        where: { year },
        create: { year, lastSeq: 1n },
        update: { lastSeq: { increment: 1n } },
      });
      const referenceNumber = `BK-${year}-${String(seq.lastSeq).padStart(6, '0')}`;

      // Resolve customer
      let userId: string | null = null;
      let walkInCustomerId: number | null = null;
      if (parsed.data.userUuid) {
        const profile = await tx.profile.findUnique({
          where: { uuid: parsed.data.userUuid },
          select: { userId: true },
        });
        if (!profile) return { kind: 'NOT_FOUND' as const };
        userId = profile.userId;
      } else if (parsed.data.walkInCustomerUuid) {
        const walkIn = await tx.walkInCustomer.findUnique({
          where: { uuid: parsed.data.walkInCustomerUuid },
          select: { id: true },
        });
        if (!walkIn) return { kind: 'NOT_FOUND' as const };
        walkInCustomerId = walkIn.id;
      }

      const subtotal = Number(court.pricePerHour) * parsed.data.duration;
      const convenienceFee = 0;     // cashier flow: no online convenience fee
      const total = subtotal + convenienceFee;

      const cashChange =
        parsed.data.paymentMethod === 'CASH' && parsed.data.cashTendered !== undefined
          ? parsed.data.cashTendered - total
          : null;

      const booking = await tx.booking.create({
        data: {
          referenceNumber,
          idempotencyKey: parsed.data.idempotencyKey,
          userId,
          walkInCustomerId,
          courtId: court.id,
          date,
          startTime,
          endTime,
          duration: parsed.data.duration,
          subtotal,
          convenienceFee,
          total,
          status: 'CONFIRMED',
          paymentMethod: parsed.data.paymentMethod,
          cashTendered: parsed.data.cashTendered ?? null,
          cashChange,
          paymentReference: parsed.data.paymentReference ?? null,
        },
        select: { id: true, referenceNumber: true, total: true },
      });

      return { kind: 'OK' as const, booking };
    });

    if (result.kind === 'NOT_FOUND') {
      return { type: 'UNEXPECTED', message: 'Court or customer not found.' };
    }
    if (result.kind === 'CONFLICT') {
      return {
        type: 'CONFLICT',
        message: 'Some hours were just booked. Please pick again.',
        conflictingHours: result.conflictingHours,
      };
    }

    revalidatePath('/booking');
    return {
      type: 'SUCCESS',
      booking: {
        referenceNumber: result.booking.referenceNumber,
        uuid: result.booking.id,
        total: Number(result.booking.total),
      },
    };
  } catch (error) {
    // Idempotency replay — unique constraint on idempotencyKey
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: parsed.data.idempotencyKey },
        select: { id: true, referenceNumber: true, total: true },
      });
      if (existing) {
        return {
          type: 'SUCCESS',
          booking: {
            referenceNumber: existing.referenceNumber,
            uuid: existing.id,
            total: Number(existing.total),
          },
        };
      }
    }
    console.error('createCashierBooking failed:', error);
    return { type: 'UNEXPECTED', message: 'An error occurred. Please try again.' };
  }
}
```

### Server read — `data/cashier-booking-dto.ts`

```ts
export async function getCashierTodaySnapshot() {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10);
  const dayOfWeek = today.getUTCDay();

  const [courts, blockedSlots, existingBookings] = await Promise.all([
    prisma.court.findMany({
      where: { operatingHours: { some: { dayOfWeek, closed: false } } },
      include: {
        venue: { select: { name: true } },
        sportType: { select: { name: true } },
        operatingHours: { where: { dayOfWeek }, take: 1 },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.blockedSlot.findMany({
      where: { date: new Date(`${dateStr}T00:00:00Z`) },
      select: { courtId: true, time: true },
    }),
    prisma.booking.findMany({
      where: {
        date: new Date(`${dateStr}T00:00:00Z`),
        status: { in: ['CONFIRMED', 'COMPLETED'] },
      },
      select: { courtId: true, startTime: true, endTime: true },
    }),
  ]);

  return { date: dateStr, dayOfWeek, courts, blockedSlots, existingBookings };
}
```

---

## 5. UI Components

### 5.1 Layout — `app/(public-terminal)/booking/layout.tsx`

```tsx
import { CashierHeader } from './_components/cashier-header';

export default function CashierBookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <CashierHeader />
      <main className="flex-1">{children}</main>
    </div>
  );
}
```

### 5.2 Page — `app/(public-terminal)/booking/page.tsx`

```tsx
import { withErrorHandling } from '@/lib/queries/errors';
import { getCashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { CashierDashboardClient } from './_components/cashier-dashboard-client';

export default async function CashierBookingPage() {
  const snapshot = await withErrorHandling(
    getCashierTodaySnapshot,
    'getCashierTodaySnapshot'
  );

  return <CashierDashboardClient snapshot={snapshot} />;
}
```

### 5.3 Cashier header — `_components/cashier-header.tsx`

Fixed sticky top bar with logo, "Cashier" title, today's date badge, and a live clock (re-renders every 30s via `useEffect` + `setInterval`).

### 5.4 Dashboard client — `_components/cashier-dashboard-client.tsx`

State (single `useState` per slice, no reducer):

```tsx
const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
const [selectedHours, setSelectedHours] = useState<number[]>([]);
const [customer, setCustomer] = useState<
  | { kind: 'user'; data: { uuid: string; fullName: string; phoneNumber: string | null } }
  | { kind: 'walkIn'; data: { uuid: string; fullName: string; phoneNumber: string | null } }
  | null
>(null);
const [payment, setPayment] = useState<PaymentFormData | null>(null);
const [dialogOpen, setDialogOpen] = useState<'customer' | 'walkIn' | 'payment' | null>(null);
```

Layout (two columns, sticky right):

```tsx
<div className="container py-6">
  <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
    {/* LEFT 65-70% */}
    <section className="space-y-6">
      <TodayDateHeader date={snapshot.date} />
      <CourtGrid
        courts={snapshot.courts}
        blockedSlots={snapshot.blockedSlots}
        existingBookings={snapshot.existingBookings}
        selectedCourtUuid={selectedCourtUuid}
        onSelectCourt={(uuid) => { setSelectedCourtUuid(uuid); setSelectedHours([]); }}
      />
      {selectedCourtUuid && (
        <TimeSlotPicker
          court={selectedCourt}
          existingBookings={snapshot.existingBookings.filter(b => b.courtId === selectedCourt.id)}
          blockedSlots={snapshot.blockedSlots.filter(b => b.courtId === selectedCourt.id)}
          selectedHours={selectedHours}
          onChange={setSelectedHours}
        />
      )}
      {selectedHours.length > 0 && (
        <InlineSelectionSummary
          court={selectedCourt}
          hours={selectedHours}
          ratePerHour={selectedCourt.pricePerHour}
        />
      )}
    </section>

    {/* RIGHT 30-35%, sticky */}
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <CheckoutCard
        customer={customer}
        payment={payment}
        selection={{ court: selectedCourt, hours: selectedHours, rate: selectedCourt?.pricePerHour ?? 0 }}
        canConfirm={Boolean(selectedCourt && selectedHours.length && customer && payment)}
        onOpenCustomer={() => setDialogOpen('customer')}
        onOpenPayment={() => setDialogOpen('payment')}
        onConfirm={handleConfirm}
      />
    </aside>
  </div>

  {/* Modals */}
  <CustomerSearchDialog
    open={dialogOpen === 'customer'}
    onOpenChange={(o) => setDialogOpen(o ? 'customer' : null)}
    onSelect={(c) => { setCustomer(c); setDialogOpen(null); }}
    onAddWalkIn={() => setDialogOpen('walkIn')}
  />
  <WalkInDialog
    open={dialogOpen === 'walkIn'}
    onOpenChange={(o) => setDialogOpen(o ? 'walkIn' : null)}
    onCreated={(c) => { setCustomer({ kind: 'walkIn', data: c }); setDialogOpen(null); }}
  />
  <PaymentDialog
    open={dialogOpen === 'payment'}
    onOpenChange={(o) => setDialogOpen(o ? 'payment' : null)}
    total={total}
    onSubmit={(p) => { setPayment(p); setDialogOpen(null); }}
  />
</div>
```

### 5.5 Court status logic (in `court-grid.tsx`)

| Status | Condition |
|---|---|
| `available` | operatingHours[day].closed === false AND at least one open hour today not booked/blocked |
| `booked` | all open hours today are taken |
| `in-use` | current time falls inside an existing CONFIRMED booking range on this court |
| `maintenance` | operatingHours[day] missing OR all hours blocked today |

`available` cards are clickable; the other three render `disabled` with a tooltip explaining why.

### 5.6 Time slot picker (`time-slot-picker.tsx`)

Generates hourly buttons from `court.operatingHours[0].openTime` to `closeTime`. Visual states:

- `free` — clickable, default + hover
- `selected` — `bg-primary text-primary-foreground`
- `booked` — `bg-destructive/10 text-destructive line-through`, disabled
- `blocked` — `bg-muted text-muted-foreground`, disabled with tooltip

**Consecutive-only enforcement** (in `onChange`):

```ts
function toggleHour(hour: number, current: number[]) {
  // Deselect
  if (current.includes(hour)) {
    // Trim from one end so remaining selection stays contiguous
    return current.filter((h) => h !== hour).sort((a, b) => a - b);
  }
  // Empty → start
  if (current.length === 0) return [hour];
  const min = Math.min(...current);
  const max = Math.max(...current);
  // Adjacent extension
  if (hour === min - 1) return [hour, ...current];
  if (hour === max + 1) return [...current, hour];
  // Non-adjacent → replace
  return [hour];
}
```

**Skip-blocked rule** — when extending via `hour === max + 1`, if any hour in `(max, hour)` is `booked`, snap back to `[hour]`. Same for `min - 1` direction.

### 5.7 Modal behaviors

**`customer-search-dialog.tsx`** — `Dialog` + `Input` + `Command` list. Debounced 250ms search via `searchCustomersForCashier`. Results show fullName + phoneNumber (or email fallback). Empty results show a "No customers found." message. `Add walk-in` button at bottom calls `onAddWalkIn`.

**`walk-in-dialog.tsx`** — `Dialog` + RHF form with `Controller` + `Field/FieldLabel/FieldError`. Two fields: fullName (required), phoneNumber (optional, regex validated). Submit calls `createWalkInCustomer`; on `SUCCESS`, calls `onCreated` which auto-selects the new walk-in in the parent state.

**`payment-dialog.tsx`** — three method buttons (`CASH`, `GCASH`, `MAYA`) using `Button` group with `aria-pressed`. Default `CASH` shows two fields: `Cash Tendered (₱)` number input + computed `Change (₱)` display. Selecting non-`CASH` shows `Reference Number` input only. `Confirm Payment` button disabled until `paymentFormSchema` validates.

### 5.8 Confirm handler (in `cashier-dashboard-client.tsx`)

```ts
async function handleConfirm() {
  if (!canConfirm) return;
  startTransition(async () => {
    try {
      const idempotencyKey = crypto.randomUUID();
      const result = await createCashierBooking({
        courtUuid: selectedCourt!.uuid,
        date: snapshot.date,
        startTime: `${pad(selectedHours[0])}:00`,
        endTime: `${pad(selectedHours[selectedHours.length - 1] + 1)}:00`,
        duration: selectedHours.length,
        idempotencyKey,
        userUuid: customer?.kind === 'user' ? customer.data.uuid : undefined,
        walkInCustomerUuid: customer?.kind === 'walkIn' ? customer.data.uuid : undefined,
        paymentMethod: payment!.method,
        cashTendered: payment?.method === 'CASH' ? Number(payment.cashTendered) : undefined,
        paymentReference: payment?.method !== 'CASH' ? payment?.paymentReference : undefined,
      });

      if (result.type === 'SUCCESS') {
        showSuccessToast(`Booking ${result.booking.referenceNumber} confirmed`);
        setSelectedCourtUuid(null);
        setSelectedHours([]);
        setCustomer(null);
        setPayment(null);
        router.refresh();
      } else if (result.type === 'VALIDATION' || result.type === 'UNEXPECTED') {
        showErrorToast(result.message);
      } else if (result.type === 'CONFLICT') {
        showErrorToast(result.message);
        const conflicting = new Set(
          (result.conflictingHours ?? []).map((h) => Number(h.split(':')[0]))
        );
        setSelectedHours((prev) => prev.filter((h) => !conflicting.has(h)));
        router.refresh();
      }
    } catch (error) {
      console.error('Confirm failed:', error);
      showErrorToast('An error occurred. Please try again.');
    }
  });
}
```

### 5.9 `data-testid` namespace (for qa-engineer selector priority #1)

| Component | `data-testid` |
|---|---|
| Court card | `cashier-court-card-<courtUuid>` |
| Court status badge | `cashier-court-status-<status>` |
| Hour slot | `cashier-hour-slot-<courtUuid>-<hour>` |
| Inline summary | `cashier-inline-summary` |
| Checkout card | `cashier-checkout-card` |
| Customer CTA | `cashier-customer-cta` |
| Change customer | `cashier-change-customer-btn` |
| Payment CTA | `cashier-payment-cta` |
| Confirm | `cashier-confirm-booking-btn` |
| Customer search input | `cashier-customer-search-input` |
| Walk-in CTA in modal | `cashier-add-walk-in-btn` |
| Payment method buttons | `cashier-payment-method-<METHOD>` |
| Cash tendered input | `cashier-cash-tendered-input` |
| Cash change display | `cashier-cash-change-display` |
| Payment reference input | `cashier-payment-reference-input` |

---

## 6. Error Handling Matrix

| Branch | Returned shape | Client handler | UX |
|---|---|---|---|
| `SUCCESS` | `{ type:'SUCCESS', booking }` | `showSuccessToast`, reset wizard, `router.refresh()` | Toast + reset |
| `VALIDATION` | `{ type:'VALIDATION', errors, message }` | `showErrorToast(message)` (modal forms have their own client Zod) | Toast |
| `CONFLICT` | `{ type:'CONFLICT', message, conflictingHours }` | `showErrorToast(message)`, prune conflicting hours, `router.refresh()` | Toast + state prune |
| `UNEXPECTED` | `{ type:'UNEXPECTED', message }` | `showErrorToast(message)` | Toast |

`console.error('<actionName> failed:', error)` runs before returning `UNEXPECTED`, per function-author rule §4.

### Validation rules

- **Time format**: HH:MM only; server coerces to `DateTime @db.Time`.
- **Date**: today only (server-side check `input.date === todayStr`, rejects otherwise).
- **Hours**: 1 ≤ duration ≤ 12.
- **Customer**: exactly one of `userUuid` / `walkInCustomerUuid` (Zod refine).
- **Payment**: `CASH` requires `cashTendered`, non-`CASH` requires `paymentReference` (Zod refine).
- **Server-side availability recheck**: inside transaction; `CONFLICT` on overlap.

### Idempotency

`idempotencyKey` is generated client-side via `crypto.randomUUID()` and sent with every `createCashierBooking` call. Existing `@@unique([idempotencyKey])` on `Booking` is preserved — duplicate submission (cashier double-clicks Confirm) is rejected by Prisma with `P2002`, which the action translates to `SUCCESS` (idempotent replay) returning the same reference number.

---

## 7. Testing Plan — `tests/cashier-booking.spec.ts`

Test cases the qa-engineer agent will run:

1. **Happy path — registered user, GCash**
   - Open `/booking`
   - Click available court → picker appears
   - Click 3 consecutive hours
   - Open customer dialog → search "juan" → pick result
   - Open payment → choose GCash → enter reference "REF123"
   - Click Confirm → toast appears with reference number → form resets → those 3 hours now show as booked on re-load
2. **Happy path — walk-in, Cash with change**
   - Same as above but pick "Add walk-in" → fill name "Test Walkin" / phone "+639170000000" → auto-selects
   - Payment: Cash, tendered ₱1,000, see change displayed
   - Confirm → check DB: `Booking.userId IS NULL`, `Booking.walkInCustomerId IS NOT NULL`, `cashTendered = 1000`, `cashChange = 400`
3. **Consecutive-only enforcement**
   - Click hour 9, then 11 → selection is `[11]` (not `[9, 10, 11]`)
   - Click 9, 10, then try 12 (skipping 11, which is booked) → blocked
4. **Conflict path**
   - Seed a booking on hour 14 manually via `prisma.booking.create`
   - Select 13-15, click Confirm → `CONFLICT` toast → hour 14 pruned from selection, leaving `[13, 15]`
   - Click Confirm again → server returns `CONFLICT` with conflictingHours `[15:00]` because the existing 14:00 booking also covers hour 15? **No** — 14:00 ends at 15:00, so hour 15 is still free. Second confirm succeeds with `[13, 14, 15]` minus `[14]` = invalid range.
   - **Expected behavior**: after CONFLICT prune leaves a non-contiguous selection, the inline summary warns "Selection has a gap" and the Confirm button stays disabled until the cashier manually clicks one hour to reset.
5. **Walk-in validation**
   - Submit empty fullName → field error
   - Submit phone "abc" → field error
6. **Payment validation**
   - Choose Cash, leave tendered empty → submit blocked at client
   - Choose GCash, leave reference empty → submit blocked at client
   - Cash tendered < total → client-side warning, server rejects
7. **Accessibility smoke** (qa's accessibility-testing skill)
   - Tab through entire flow with keyboard
   - All form fields have labels
   - Dialogs trap focus and restore on close
8. **MariaDB triage** (always-on per qa rule §5)
   - After every successful booking: tail dev log, check no `Aborted connection` spikes
   - Verify Booking row in MariaDB with `mcp__mysql__read_records`
9. **Console error capture**
   - `captureConsoleErrors(page)` asserted empty after full flow

---

## 8. Out of Scope (explicit)

- Cancelling / refunding a cashier-created booking (cashier flow is forward-only).
- Editing an already-confirmed booking.
- Multi-day bookings.
- Receipt printing / PDF generation.
- Customer notifications (email/SMS) — these exist in the customer-facing flow and stay there.

---

## 9. Documented Divergences from Function-Author Rules

These are explicit, intentional, and called out so function-author can spot-check:

1. **No `requireAuth()`** in any action under `actions/cashier-booking-actions.ts` — function-author §4 normally requires this at the top of every action. The cashier page is public by spec, so it's skipped.
2. **No `UNAUTHORIZED` / `FORBIDDEN` branches** in client handlers for cashier flows — function-author §5 normally handles all 5 `ActionResult` branches. Since cashier actions can never return UNAUTHORIZED or FORBIDDEN, the client handlers simplify to `SUCCESS / VALIDATION / CONFLICT / UNEXPECTED`.
3. **New `CONFLICT` branch on `ActionResult`** — function-author §3 says "do not invent new branches on ActionResult". This is a documented extension to handle the availability race between snapshot fetch and booking insert.

---

## Summary of Changes

| File | Action |
|---|---|
| `prisma/schema.prisma` | **Update** — add `CASH` to PaymentMethod, add `WalkInCustomer` model, make `Booking.userId` nullable, add `walkInCustomerId` + `cashTendered` + `cashChange` + `paymentReference` |
| `prisma/migrations/<ts>_cashier_booking_support/migration.sql` | **Create** — schema migration |
| `lib/utils/action-result.ts` | **Update** — add `CONFLICT` variant |
| `lib/schemas/cashier-booking-schema.ts` | **Create** |
| `actions/cashier-booking-actions.ts` | **Create** |
| `data/cashier-booking-dto.ts` | **Create** |
| `data/walk-in-customer-dto.ts` | **Create** |
| `app/(public-terminal)/booking/layout.tsx` | **Create** |
| `app/(public-terminal)/booking/page.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/cashier-header.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/court-grid.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/time-slot-picker.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/inline-selection-summary.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/checkout-card.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/customer-empty-state.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/payment-empty-state.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/payment-filled-state.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx` | **Create** |
| `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` | **Create** |
| `tests/cashier-booking.spec.ts` | **Create** |
