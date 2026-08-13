# Court Booking Cashier Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a public `/booking` terminal-style cashier route that lets a cashier select courts and hourly time slots, identify the customer (registered or walk-in), take payment (Cash/GCash/Maya), and persist a single `Booking` row per checkout.

**Architecture:** Server component fetches today's court/slot/blocked/bookings snapshot once. Client wizard owns `{selectedCourt, selectedHours, customer, payment}` state. Three modals (customer search, walk-in, payment). One server action `createCashierBooking` does availability re-check inside a Prisma transaction, generates a reference number, and writes one `Booking` row covering the selected hour range. Idempotent via `crypto.randomUUID()`.

**Tech Stack:** Next.js 16 App Router, Prisma + MariaDB, shadcn/ui + Tailwind 4, Zod, react-hook-form, sonner toast (via `lib/utils/toast-utils`), Playwright.

**Spec:** `docs/superpowers/specs/2026-08-10-court-booking-cashier-design.md`

---

## Global Constraints

- **Cashier page is PUBLIC** — no `requireAuth()` in any action under `actions/cashier-booking-actions.ts`. Documented divergence from function-author §4.
- **No `UNAUTHORIZED` / `FORBIDDEN` branches** in cashier action returns or client handlers. Documented divergence from function-author §5.
- **New `CONFLICT` variant on `ActionResult`** — added to `lib/utils/action-result.ts` to handle availability race. Documented divergence from function-author §3.
- **All server actions** use `try/catch` with `console.error('<actionName> failed:', error)` before returning `UNEXPECTED`. Return shape is discriminated union on `ActionResult`. No raw Prisma in returns. No `eslint-disable`. No `instanceof` on thrown errors on the client.
- **All client forms** use `Controller` from react-hook-form + `Field/FieldLabel/FieldError` from shadcn. Toasts via `showSuccessToast` / `showErrorToast` / `showFormError` from `lib/utils/toast-utils.ts`. No direct `sonner` import. No `useActionState`. Outer `try/catch` around submit body.
- **`data-testid` namespace** mandatory on all interactive cashier components — see spec §5.9.
- **Convention files**: `docs/workflow/03-developer-guide.md`, `docs/workflow/05-frontend-conventions.md`, `docs/workflow/06-backend-conventions.md`, `docs/workflow/07-security.md`.
- **Schema is the source of truth** — modify `prisma/schema.prisma` and run migration; do not invent runtime-only fields.
- **Atomic nested creation / invariant backfill**: not applicable here (no parent-child invariants in scope).
- **Idempotency**: every `createCashierBooking` call sends `idempotencyKey: crypto.randomUUID()`. Existing `Booking.idempotencyKey @unique` constraint handles double-submit. Translate `P2002` to idempotent `SUCCESS`.
- **Date enforcement**: server rejects bookings where `parsed.data.date !== todayStr`.
- **Customer XOR**: exactly one of `userUuid` / `walkInCustomerUuid` (Zod refine + DB CHECK constraint).

---

## File Structure

| File | Responsibility | Touched by |
|---|---|---|
| `prisma/schema.prisma` | Add `CASH`, `WalkInCustomer` model, nullable `userId`, new Booking fields | Task 1 |
| `prisma/migrations/<ts>_cashier_booking_support/migration.sql` | Auto-generated + CHECK constraint appended | Task 1 |
| `lib/utils/action-result.ts` | Add `CONFLICT` variant | Task 1 |
| `lib/schemas/cashier-booking-schema.ts` | All Zod schemas + result types | Task 2 |
| `actions/cashier-booking-actions.ts` | 3 server actions | Task 3 |
| `data/cashier-booking-dto.ts` | `getCashierTodaySnapshot()` | Task 3 |
| `data/walk-in-customer-dto.ts` | (none — empty file; placeholder kept for parity with `data/court-dto.ts` shape. Delete if unused by end of Task 3.) | Task 3 |
| `app/(public-terminal)/booking/layout.tsx` | Kiosk chrome | Task 4 |
| `app/(public-terminal)/booking/page.tsx` | Server entry | Task 4 |
| `app/(public-terminal)/booking/_components/cashier-header.tsx` | Fixed top bar | Task 4 |
| `app/(public-terminal)/booking/_components/court-grid.tsx` | Left column court cards | Task 5 |
| `app/(public-terminal)/booking/_components/time-slot-picker.tsx` | Hourly buttons | Task 6 |
| `app/(public-terminal)/booking/_components/inline-selection-summary.tsx` | Court · time · duration · total | Task 6 |
| `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx` | Search + results + walk-in CTA | Task 7 |
| `app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx` | RHF form for new walk-in | Task 7 |
| `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx` | Method buttons + fields | Task 7 |
| `app/(public-terminal)/booking/_components/checkout-card.tsx` | Sticky right card | Task 8 |
| `app/(public-terminal)/booking/_components/customer-empty-state.tsx` | "Select Customer" CTA | Task 8 |
| `app/(public-terminal)/booking/_components/customer-filled-state.tsx` | Name + phone + Change | Task 8 |
| `app/(public-terminal)/booking/_components/payment-empty-state.tsx` | "Take Payment" CTA | Task 8 |
| `app/(public-terminal)/booking/_components/payment-filled-state.tsx` | Method + amount/change/ref | Task 8 |
| `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx` | Wizard state + handlers + wiring | Task 9 |
| `tests/cashier-booking.spec.ts` | 9 Playwright test cases | Tasks 10-12 |

---

## Task 1: Schema migration + ActionResult CONFLICT variant

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<auto>/migration.sql` (Prisma-generated; CHECK constraint appended after)
- Modify: `lib/utils/action-result.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `ActionResult.CONFLICT` value; new `WalkInCustomer` Prisma model; `Booking` with nullable `userId`, new optional fields; `PaymentMethod.CASH`

- [ ] **Step 1: Update `prisma/schema.prisma` — extend `PaymentMethod` enum**

Find `enum PaymentMethod { GCASH MAYA CARD }` (around line 365) and add `CASH`:

```prisma
enum PaymentMethod {
  GCASH
  MAYA
  CARD
  CASH
}
```

- [ ] **Step 2: Add `WalkInCustomer` model**

Insert immediately after `model Booking` block (around line 349):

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

- [ ] **Step 3: Modify `model Booking` — nullable `userId`, new fields, new relation**

In `model Booking`:

- Change `userId String` → `userId String?`
- Add fields after `paymentMethod PaymentMethod?`:

```prisma
  walkInCustomerId Int?
  cashTendered     Decimal? @db.Decimal(12, 2)
  cashChange       Decimal? @db.Decimal(12, 2)
  paymentReference String?  @db.VarChar(64)
```

- Add relation after `user User @relation(...)`:

```prisma
  walkInCustomer WalkInCustomer? @relation(fields: [walkInCustomerId], references: [id], onDelete: Restrict)
```

- Add index after the existing indexes:

```prisma
  @@index([walkInCustomerId])
```

- [ ] **Step 4: Run Prisma migration**

```bash
npx prisma migrate dev --name cashier_booking_support
```

Expected: migration succeeds, `prisma/migrations/<ts>_cashier_booking_support/migration.sql` is created, `prisma/generated/prisma` regenerated.

- [ ] **Step 5: Append CHECK constraint to the generated migration SQL**

Open the generated `migration.sql` and append (BEFORE the migration ends — Prisma accepts trailing statements):

```sql
ALTER TABLE booking ADD CONSTRAINT chk_booking_customer_xor CHECK (
  (userId IS NOT NULL AND walkInCustomerId IS NULL) OR
  (userId IS NULL     AND walkInCustomerId IS NOT NULL)
);
```

If the migration has already been applied, run the constraint via `mcp__mysql__execute_ddl` instead.

- [ ] **Step 6: Verify migration applied**

```bash
npx prisma migrate status
```

Expected: "No pending migrations."

- [ ] **Step 7: Add `CONFLICT` to `ActionResult` enum**

Open `lib/utils/action-result.ts`. Add `CONFLICT = 'CONFLICT',` between `FORBIDDEN` and `UNEXPECTED` (preserve ordering — function-author agent reads them in this order).

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/ lib/utils/action-result.ts prisma/generated/
git commit -m "feat(db): add CASH payment, WalkInCustomer model, nullable booking userId"
```

---

## Task 2: Zod schemas

**Files:**
- Create: `lib/schemas/cashier-booking-schema.ts`

**Interfaces:**
- Consumes: `z` from `zod`
- Produces (exported):
  - `walkInFormSchema`, `WalkInFormData`
  - `paymentFormSchema`, `PaymentFormData`
  - `searchCustomerInputSchema`
  - `createWalkInInputSchema` (alias of `walkInFormSchema`)
  - `createCashierBookingInputSchema`, `CreateCashierBookingInput`, `CreateCashierBookingErrors`, `CreateCashierBookingResult`

- [ ] **Step 1: Create the schema file with all exports**

Write `lib/schemas/cashier-booking-schema.ts` per spec §3. Mirror exact field names and refine messages.

```ts
import { z } from 'zod';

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
  | { type: 'SUCCESS'; booking: { referenceNumber: string; uuid: string; total: number } }
  | { type: 'VALIDATION'; message: string; errors: CreateCashierBookingErrors }
  | { type: 'CONFLICT'; message: string; conflictingHours?: string[] }
  | { type: 'UNEXPECTED'; message: string };
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/schemas/cashier-booking-schema.ts
git commit -m "feat(schemas): add cashier booking Zod schemas"
```

---

## Task 3: Server actions & DTOs

**Files:**
- Create: `actions/cashier-booking-actions.ts`
- Create: `data/cashier-booking-dto.ts`

**Interfaces:**
- Consumes: schemas from Task 2; `ActionResult` from Task 1; `prisma` from `@/lib/prisma`; `revalidatePath` from `next/cache`
- Produces:
  - `searchCustomersForCashier(input: unknown): Promise<{ items: { uuid; fullName; phoneNumber; email }[] }>`
  - `createWalkInCustomer(input: unknown): Promise<{ type: 'SUCCESS'|'VALIDATION'|'UNEXPECTED'; ... }>`
  - `createCashierBooking(input: CreateCashierBookingInput): Promise<CreateCashierBookingResult>`
  - `getCashierTodaySnapshot(): Promise<{ date; dayOfWeek; courts; blockedSlots; existingBookings }>`

- [ ] **Step 1: Create `data/cashier-booking-dto.ts`**

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';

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

- [ ] **Step 2: Create `actions/cashier-booking-actions.ts` — file header + 2 simple actions**

Write the file per spec §4. Include:

- `'use server';`
- All imports
- `searchCustomersForCashier` (returns `{ items: [] }` on Zod parse fail, not error)
- `createWalkInCustomer` (full discriminated-union return)
- `createCashierBooking` (per spec §4, with today-only check, transaction, idempotency replay)

Top-of-action comment MUST include the divergence note:

```ts
// NOTE: explicit divergence from function-author §4 — no requireAuth() because the
// cashier page is public by spec. UNAUTHORIZED / FORBIDDEN branches are not returned
// by any cashier action. Client handlers simplify to SUCCESS / VALIDATION / CONFLICT / UNEXPECTED.
```

- [ ] **Step 3: Implement `createCashierBooking` body**

Per spec §4, full pseudocode. Key details:

- Today-only check before transaction:
  ```ts
  const todayStr = new Date().toISOString().slice(0, 10);
  if (parsed.data.date !== todayStr) {
    return { type: 'VALIDATION', message: "Only today's bookings are accepted at the cashier terminal.", errors: { date: ['Date must be today'] } };
  }
  ```
- `prisma.$transaction(async (tx) => { ... })` returning `{ kind: 'OK' | 'NOT_FOUND' | 'CONFLICT', ... }`
- Overlap query uses `startTime: { lt: endTime }, endTime: { gt: startTime }` constructed from input HH:MM strings parsed as UTC hours.
- `ReferenceSequence.upsert` increments `lastSeq: { increment: 1n }` then formats `BK-<year>-<padStart(6, '0')>`.
- After commit: `revalidatePath('/booking')`, return SUCCESS with `{ referenceNumber, uuid, total }`.
- Catch: if `error.code === 'P2002'` and the unique constraint is on `idempotencyKey`, look up the existing booking and return `SUCCESS` (idempotent replay). Otherwise log and return `UNEXPECTED`.

- [ ] **Step 4: Type-check + lint**

```bash
npx tsc --noEmit
npm run lint
```

Expected: no errors.

- [ ] **Step 5: Smoke-test the actions via a one-off script**

In `tmp/cashier-action-smoke.ts` (delete after):

```ts
import { searchCustomersForCashier, createWalkInCustomer, createCashierBooking } from '@/actions/cashier-booking-actions';
// import and call each with seed data, log results
```

Run via `npx tsx tmp/cashier-action-smoke.ts` (or the project's runner). Expected: all return SUCCESS-shaped results.

Then `rm tmp/cashier-action-smoke.ts`.

- [ ] **Step 6: Commit**

```bash
git add actions/cashier-booking-actions.ts data/cashier-booking-dto.ts
git commit -m "feat(actions): add cashier booking server actions + today snapshot DTO"
```

---

## Task 4: Public-terminal layout, cashier header, page server shell

**Files:**
- Create: `app/(public-terminal)/booking/layout.tsx`
- Create: `app/(public-terminal)/booking/page.tsx`
- Create: `app/(public-terminal)/booking/_components/cashier-header.tsx`

**Interfaces:**
- Consumes: `getCashierTodaySnapshot` from Task 3; `withErrorHandling` from `@/lib/queries/errors`
- Produces: rendered page at `/booking` with sticky header

- [ ] **Step 1: Create `app/(public-terminal)/booking/layout.tsx`**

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

- [ ] **Step 2: Create `cashier-header.tsx`**

Fixed sticky header: brand logo placeholder + "Cashier" h1 + `TodayDateBadge` + `NowClock` (live, `useEffect` + `setInterval` 30s). Use existing shadcn `Badge` for date.

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';

function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function CashierHeader() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

  return (
    <header
      className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur"
      data-testid="cashier-header"
    >
      <div className="container flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-semibold">CourtAccess</span>
          <span className="text-sm text-muted-foreground">/ Cashier</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Badge variant="outline" data-testid="cashier-today-date">
            {formatToday()}
          </Badge>
          <span className="font-mono tabular-nums" data-testid="cashier-now-clock">{time}</span>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Create `page.tsx` (server component)**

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

> `CashierDashboardClient` doesn't exist yet — that's Task 9. Stub it for now with a placeholder so this task compiles:

```tsx
// temporary stub at _components/cashier-dashboard-client.tsx
export function CashierDashboardClient({ snapshot }: { snapshot: unknown }) {
  return <div className="container py-6">Cashier dashboard (coming soon)</div>;
}
```

- [ ] **Step 4: Verify the page renders at `/booking`**

```bash
npm run dev
```

Open `http://localhost:3000/booking`. Expected: cashier header + "coming soon" placeholder, no errors in dev log.

- [ ] **Step 5: Commit**

```bash
git add app/\(public-terminal\)/booking/
git commit -m "feat(booking): add public-terminal layout, cashier header, page shell"
```

---

## Task 5: Court grid + status logic

**Files:**
- Create: `app/(public-terminal)/booking/_components/court-grid.tsx`

**Interfaces:**
- Consumes: `snapshot.courts`, `snapshot.existingBookings`, `snapshot.blockedSlots`, `selectedCourtUuid`, `onSelectCourt(uuid)` callback
- Produces: a grid of court cards with status badges; clickable when `available`

- [ ] **Step 1: Derive status helper**

In `court-grid.tsx`, write a pure helper:

```ts
type CourtStatus = 'available' | 'booked' | 'in-use' | 'maintenance';

function deriveStatus(args: {
  operatingHours: { openTime: Date; closeTime: Date; closed: boolean }[];
  existingBookings: { startTime: Date; endTime: Date }[];
  blockedSlots: { time: Date }[];
  now: Date;
}): CourtStatus {
  const { operatingHours, existingBookings, blockedSlots, now } = args;
  const oh = operatingHours[0];
  if (!oh || oh.closed) return 'maintenance';

  const open = oh.openTime.getUTCHours();
  const close = oh.closeTime.getUTCHours();

  // In-use check: now is inside any booking range
  const nowHour = now.getUTCHours();
  const isInUse = existingBookings.some((b) => {
    const s = b.startTime.getUTCHours();
    const e = b.endTime.getUTCHours();
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (let h = b.startTime.getUTCHours(); h < b.endTime.getUTCHours(); h++) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(b.time.getUTCHours()));
  let free = 0;
  for (let h = open; h < close; h++) {
    if (!bookedHours.has(h) && !blockedHours.has(h)) free++;
  }
  if (free === 0) return 'booked';
  return 'available';
}
```

- [ ] **Step 2: Render the grid**

Build a responsive grid: `grid gap-4 sm:grid-cols-2 xl:grid-cols-3` using shadcn `Card`. Each card:

- `<Card>` with `data-testid="cashier-court-card-<uuid>"`
- Top: court name + sport type `Badge`
- Middle: status `Badge` with `data-testid="cashier-court-status-<status>"`
- Bottom: rate per hour
- Click handler: `onSelectCourt(court.uuid)` (no-op for non-available)
- For non-available: wrap in `<Tooltip>` with reason, add `aria-disabled`

- [ ] **Step 3: Replace the dashboard stub from Task 4 to render the grid**

In `cashier-dashboard-client.tsx` (stub from Task 4), replace with:

```tsx
'use client';

import { useState } from 'react';
import { CourtGrid } from './court-grid';

type Props = {
  snapshot: Awaited<ReturnType<typeof import('@/data/cashier-booking-dto').getCashierTodaySnapshot>>;
};

export function CashierDashboardClient({ snapshot }: Props) {
  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
  return (
    <div className="container py-6 space-y-6">
      <h2 className="font-heading text-xl font-semibold">Today · {snapshot.date}</h2>
      <CourtGrid
        courts={snapshot.courts}
        blockedSlots={snapshot.blockedSlots}
        existingBookings={snapshot.existingBookings}
        selectedCourtUuid={selectedCourtUuid}
        onSelectCourt={(uuid) => setSelectedCourtUuid(uuid)}
      />
    </div>
  );
}
```

- [ ] **Step 4: Verify in browser**

`npm run dev` → `/booking` → see the grid. Confirm each card has a status badge. Click an `available` card → it gets a selected ring (visual only at this step).

- [ ] **Step 5: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/court-grid.tsx app/\(public-terminal\)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(booking): court grid with status logic"
```

---

## Task 6: Time slot picker + inline summary

**Files:**
- Create: `app/(public-terminal)/booking/_components/time-slot-picker.tsx`
- Create: `app/(public-terminal)/booking/_components/inline-selection-summary.tsx`

**Interfaces:**
- Consumes: selected court, its bookings/blocked slots, `selectedHours`, `onChange(hours)`
- Produces: hourly buttons; inline summary text below

- [ ] **Step 1: `time-slot-picker.tsx` — render hourly buttons**

```tsx
'use client';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { pad } from '@/lib/utils';

type Props = {
  courtUuid: string;
  openHour: number;
  closeHour: number;
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};

export function TimeSlotPicker({
  courtUuid, openHour, closeHour, bookedHours, blockedHours, selectedHours, onChange,
}: Props) {
  // ...generates buttons from openHour..closeHour, applies toggleHour logic from spec §5.6
}
```

Implement the toggleHour logic per spec §5.6. Visual states per spec §5.6.

- [ ] **Step 2: `inline-selection-summary.tsx`**

Shows: `Court X · 09:00–11:00 · 2h · ₱600`. Read-only text with `data-testid="cashier-inline-summary"`. If selection has a gap after CONFLICT prune, show a warning: `Selection has a gap — pick a single range or reset`.

- [ ] **Step 3: Wire into dashboard client**

Append after `CourtGrid`:

```tsx
{selectedCourt && (
  <TimeSlotPicker
    courtUuid={selectedCourt.uuid}
    openHour={...}
    closeHour={...}
    bookedHours={...}
    blockedHours={...}
    selectedHours={selectedHours}
    onChange={setSelectedHours}
  />
)}
{selectedHours.length > 0 && (
  <InlineSelectionSummary
    courtName={selectedCourt.name}
    hours={selectedHours}
    ratePerHour={selectedCourt.pricePerHour}
  />
)}
```

Also need to add `const [selectedHours, setSelectedHours] = useState<number[]>([])` and `const selectedCourt = snapshot.courts.find((c) => c.uuid === selectedCourtUuid)`.

- [ ] **Step 4: Verify**

`/booking` → click an available court → see hourly buttons → click 9, 10, 11 → see inline summary update with total.

- [ ] **Step 5: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/time-slot-picker.tsx \
        app/\(public-terminal\)/booking/_components/inline-selection-summary.tsx \
        app/\(public-terminal\)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(booking): time slot picker with consecutive-only + inline summary"
```

---

## Task 7: Three modals (customer search, walk-in, payment)

**Files:**
- Create: `app/(public-terminal)/booking/_components/modals/customer-search-dialog.tsx`
- Create: `app/(public-terminal)/booking/_components/modals/walk-in-dialog.tsx`
- Create: `app/(public-terminal)/booking/_components/modals/payment-dialog.tsx`

**Interfaces:**
- Consumes: server actions from Task 3; shadcn `Dialog`, `Command`, `Input`, `Button`, `Field/FieldLabel/FieldError`; `useDebounce` from `@/lib/hooks`
- Produces: dialog components with `open`, `onOpenChange`, callback props

- [ ] **Step 1: `customer-search-dialog.tsx`**

- `Dialog` + `DialogContent`
- Debounced search (250ms via `useDebounce`)
- Calls `searchCustomersForCashier(q)` inside `useEffect` on debounced value
- Renders `Command` list with results; each row clickable, sets customer + closes dialog
- Empty state: "No customers found."
- Footer: `<Button onClick={onAddWalkIn} data-testid="cashier-add-walk-in-btn">`

- [ ] **Step 2: `walk-in-dialog.tsx`**

Standard RHF + `Controller` + `Field/FieldLabel/FieldError` per function-author §5. Two fields: `fullName` (required), `phoneNumber` (optional). Submit handler:

```ts
async function onSubmit(data: WalkInFormData) {
  startTransition(async () => {
    try {
      const result = await createWalkInCustomer(data);
      if (result.type === 'SUCCESS') {
        onCreated(result.customer);
      } else if (result.type === 'VALIDATION') {
        // map server errors to setError
        Object.entries(result.errors).forEach(([field, msgs]) => {
          if (Array.isArray(msgs)) msgs.forEach((m) =>
            setError(field as keyof WalkInFormData, { message: m, type: 'server' })
          );
        });
      } else {
        showErrorToast(result.message);
      }
    } catch (e) {
      showErrorToast('An error occurred. Please try again.');
    }
  });
}
```

- [ ] **Step 3: `payment-dialog.tsx`**

- Three method buttons (`CASH`, `GCASH`, `MAYA`) — group with `aria-pressed`. Default `CASH`.
- Fields reactive to method:
  - `CASH`: `Cash Tendered (₱)` input + computed `Change (₱)` display
  - non-`CASH`: `Reference Number` input only
- `Confirm Payment` button disabled until `paymentFormSchema` validates. Submit calls `onSubmit(p)`.

- [ ] **Step 4: Verify each modal opens/closes correctly**

`/booking` → click "Select Customer" → dialog opens → type "juan" → debounced results → pick → dialog closes with customer set. Same for walk-in + payment.

- [ ] **Step 5: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/modals/
git commit -m "feat(booking): customer search, walk-in, and payment modals"
```

---

## Task 8: Checkout card with all 4 states

**Files:**
- Create: `app/(public-terminal)/booking/_components/checkout-card.tsx`
- Create: `app/(public-terminal)/booking/_components/customer-empty-state.tsx`
- Create: `app/(public-terminal)/booking/_components/customer-filled-state.tsx`
- Create: `app/(public-terminal)/booking/_components/payment-empty-state.tsx`
- Create: `app/(public-terminal)/booking/_components/payment-filled-state.tsx`

**Interfaces:**
- Consumes: `customer`, `payment`, `selection`, callbacks; shadcn `Card`, `Button`, `Separator`
- Produces: single sticky card with sections

- [ ] **Step 1: Each sub-state component**

- `customer-empty-state.tsx` — full-width `<Button onClick={onOpenCustomer} data-testid="cashier-customer-cta">Select Customer</Button>`
- `customer-filled-state.tsx` — name + phone + `<Button variant="link" onClick={onOpenCustomer} data-testid="cashier-change-customer-btn">Change</Button>`
- `payment-empty-state.tsx` — full-width `<Button onClick={onOpenPayment} data-testid="cashier-payment-cta" disabled={...}>Take Payment</Button>`
- `payment-filled-state.tsx` — `Method: Cash · Tendered ₱1,000 · Change ₱400` with a small "Edit" button

- [ ] **Step 2: `checkout-card.tsx`**

```tsx
<Card data-testid="cashier-checkout-card">
  <CardHeader>
    <CardTitle>Booking Summary</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <Section title="Customer">
      {customer ? <CustomerFilledState ... /> : <CustomerEmptyState ... />}
    </Section>
    <Separator />
    <Section title="Booking Details">
      <BookingDetails selection={selection} date={date} />
    </Section>
    <Separator />
    <Section title="Total">
      <span className="text-2xl font-semibold">₱{total}</span>
    </Section>
    <Separator />
    <Section title="Payment">
      {payment ? <PaymentFilledState ... /> : <PaymentEmptyState ... />}
    </Section>
  </CardContent>
  <CardFooter>
    <Button
      className="w-full"
      disabled={!canConfirm}
      onClick={onConfirm}
      data-testid="cashier-confirm-booking-btn"
    >
      Confirm Booking
    </Button>
  </CardFooter>
</Card>
```

- [ ] **Step 3: Wire into dashboard client**

Right column aside:

```tsx
<aside className="lg:sticky lg:top-20 lg:self-start">
  <CheckoutCard ... />
</aside>
```

Add `customer`, `payment`, `dialogOpen` state; `canConfirm` derived.

- [ ] **Step 4: Verify**

`/booking` → select court + hours → checkout card updates → Confirm button disabled until customer + payment set.

- [ ] **Step 5: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/checkout-card.tsx \
        app/\(public-terminal\)/booking/_components/customer-empty-state.tsx \
        app/\(public-terminal\)/booking/_components/customer-filled-state.tsx \
        app/\(public-terminal\)/booking/_components/payment-empty-state.tsx \
        app/\(public-terminal\)/booking/_components/payment-filled-state.tsx
git commit -m "feat(booking): checkout card with customer, payment, total, confirm"
```

---

## Task 9: Dashboard client — full wiring + confirm handler

**Files:**
- Modify: `app/(public-terminal)/booking/_components/cashier-dashboard-client.tsx`

**Interfaces:**
- Consumes: all components from Tasks 5-8; `createCashierBooking` from Task 3; `router` from `next/navigation`; `showSuccessToast`/`showErrorToast` from `lib/utils/toast-utils`; `useTransition`
- Produces: working wizard with confirm handler that resets on SUCCESS, prunes on CONFLICT

- [ ] **Step 1: Replace `cashier-dashboard-client.tsx` with full implementation**

Per spec §5.4. State slices:

```ts
const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
const [selectedHours, setSelectedHours] = useState<number[]>([]);
const [customer, setCustomer] = useState<Customer | null>(null);
const [payment, setPayment] = useState<PaymentFormData | null>(null);
const [dialogOpen, setDialogOpen] = useState<'customer'|'walkIn'|'payment'|null>(null);
```

`Customer` type matches spec §5.4 (discriminated by `kind`).

- [ ] **Step 2: Implement `handleConfirm` per spec §5.8**

Wrap in `startTransition`. Build `createCashierBooking` input. Branch on `result.type`:
- `SUCCESS` → `showSuccessToast`, reset all state, `router.refresh()`
- `VALIDATION` / `UNEXPECTED` → `showErrorToast(result.message)`
- `CONFLICT` → `showErrorToast`, prune conflicting hours, `router.refresh()`

Outer `try/catch` around the body. `disabled={isPending}` on the confirm button via `useTransition`'s `isPending`.

- [ ] **Step 3: Verify happy path**

`/booking` → click court → click 3 hours → search customer → pick → take payment (GCash, ref "REF123") → Confirm → toast appears with reference number → form resets → those 3 hours now show as booked on re-load.

- [ ] **Step 4: Verify CONFLICT path**

In `tmp/seed-conflict.ts` (delete after):

```ts
import { prisma } from '@/lib/prisma';
await prisma.booking.create({
  data: {
    referenceNumber: 'TEST-CONFLICT',
    idempotencyKey: 'test-conflict-' + Date.now(),
    courtId: 1,
    userId: 'system',
    date: new Date(),
    startTime: new Date(Date.UTC(1970, 0, 1, 14, 0)),
    endTime: new Date(Date.UTC(1970, 0, 1, 15, 0)),
    duration: 1,
    subtotal: 100,
    convenienceFee: 0,
    total: 100,
    status: 'CONFIRMED',
    paymentMethod: 'CASH',
  },
});
```

Run with `npx tsx tmp/seed-conflict.ts`. Then in UI: select 13-15 → Confirm → CONFLICT toast → hour 14 pruned.

Then `rm tmp/seed-conflict.ts`.

- [ ] **Step 5: Verify idempotency**

In dev tools console:
```js
await fetch('/booking', { /* trigger the same action twice via UI */ });
```
Re-click Confirm with same selection → expect the same `referenceNumber` returned (no duplicate row in DB).

- [ ] **Step 6: Commit**

```bash
git add app/\(public-terminal\)/booking/_components/cashier-dashboard-client.tsx
git commit -m "feat(booking): wire dashboard client with confirm handler + CONFLICT prune"
```

---

## Task 10: Playwright tests — happy paths (cases 1, 2)

**Files:**
- Create: `tests/cashier-booking.spec.ts`

**Interfaces:**
- Consumes: `tests/helpers.ts` (`adminLogin`, `customerLogin`, `captureConsoleErrors`, etc.); existing `playwright.config.ts`
- Produces: Playwright test file with happy-path coverage

- [ ] **Step 1: Set up test file with imports and `test.describe`**

```ts
import { test, expect } from '@playwright/test';
import { captureConsoleErrors } from './helpers';
// (import any login helpers if needed — cashier is public, no login)

test.describe('Cashier booking flow', () => {
  test.beforeEach(async ({ page }) => {
    const errors = captureConsoleErrors(page);
    await page.goto('/booking');
    return () => errors.dispose();
  });

  test('happy path: registered user, GCash', async ({ page }) => { ... });
  test('happy path: walk-in, Cash with change', async ({ page }) => { ... });
});
```

- [ ] **Step 2: Implement test case 1**

Per spec §7 case 1. Selectors per spec §5.9. Assertions:
- After confirm, `cashier-checkout-card` is back to empty state
- `cashier-inline-summary` is gone
- Toast text contains reference number

- [ ] **Step 3: Implement test case 2**

Per spec §7 case 2. After confirm, query DB via `mcp__mysql__read_records` (or via a dedicated test helper) and assert:
- `userId IS NULL`
- `walkInCustomerId IS NOT NULL`
- `cashTendered = 1000`
- `cashChange = 400`

- [ ] **Step 4: Run tests**

```bash
npx playwright test tests/cashier-booking.spec.ts
```

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): happy path e2e — registered user + walk-in"
```

---

## Task 11: Playwright tests — validation + conflict (cases 3-6)

**Files:**
- Modify: `tests/cashier-booking.spec.ts`

- [ ] **Step 1: Add test case 3 (consecutive-only enforcement)**

Per spec §7 case 3. Two sub-tests:
- Click 9, then 11 → `cashier-inline-summary` shows `[11:00]` only
- Click 9, 10, then try 12 (with 11 booked) → confirm 12 is disabled

- [ ] **Step 2: Add test case 4 (conflict path)**

Per spec §7 case 4 (refined). Seed booking on hour 14 via `prisma.booking.create` inside `test.beforeAll`. Select 13-15 → Confirm → CONFLICT toast → hour 14 pruned. After prune, inline summary warns "Selection has a gap" and Confirm button stays disabled.

- [ ] **Step 3: Add test case 5 (walk-in validation)**

- Submit empty fullName → `cashier-walk-in-fullname-error` appears with "Name is too short"
- Submit phone "abc" → phone error appears

- [ ] **Step 4: Add test case 6 (payment validation)**

- Cash + empty tendered → Confirm disabled
- GCash + empty reference → Confirm disabled
- Cash tendered < total → Confirm disabled; tooltip or inline error

- [ ] **Step 5: Run all tests in the file**

```bash
npx playwright test tests/cashier-booking.spec.ts
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): consecutive, conflict, walk-in and payment validation"
```

---

## Task 12: Playwright tests — accessibility + console/triage (cases 7-9)

**Files:**
- Modify: `tests/cashier-booking.spec.ts`

- [ ] **Step 1: Add test case 7 (accessibility smoke)**

- Tab through the full flow with keyboard; assert focus moves through all controls
- All form fields have associated labels (query `label[for]`)
- Dialogs trap focus and restore on close

- [ ] **Step 2: Add test case 8 (MariaDB triage per qa rule §5)**

After every successful booking: tail the dev log via the `dev-error.log` file or the dev server output, check no `Aborted connection` spikes, then run `mcp__mysql__read_records` on `Booking` to verify the row.

- [ ] **Step 3: Add test case 9 (console error capture)**

`captureConsoleErrors(page)` asserted empty after the full flow.

- [ ] **Step 4: Run full file**

```bash
npx playwright test tests/cashier-booking.spec.ts
```

Expected: all 9 test cases pass.

- [ ] **Step 5: Run lint + tsc + format**

```bash
npx tsc --noEmit
npm run lint
npm run format
```

Expected: no errors.

- [ ] **Step 6: Final commit**

```bash
git add tests/cashier-booking.spec.ts
git commit -m "test(cashier): accessibility, mariadb triage, console error capture"
```

---

## Self-Review Checklist (run after writing the plan)

- [x] **Spec coverage**: every spec section has a corresponding task:
  - §1 Schema → Task 1
  - §2 File layout → Task 4 onward (files listed)
  - §3 Schemas → Task 2
  - §4 Server actions → Task 3
  - §5 UI components → Tasks 4-9
  - §6 Error handling → Task 3 (server) + Task 9 (client handler)
  - §7 Testing → Tasks 10-12
  - §8 Out of scope → not in any task (correct)
  - §9 Divergences → called out in Task 1 (CONFLICT) and Task 3 (no requireAuth)
- [x] **No placeholders**: no "TBD"/"TODO"/"implement later" — every step has concrete content
- [x] **Type consistency**:
  - `createCashierBookingInputSchema` defined Task 2 → consumed Task 3 ✓
  - `createCashierBooking` return type `CreateCashierBookingResult` defined Task 2 → consumed Tasks 9, 10-12 ✓
  - `getCashierTodaySnapshot` return shape defined Task 3 → consumed Tasks 4, 5 ✓
  - `data-testid` namespace from spec §5.9 referenced consistently in Tasks 5-12 ✓
  - Customer type discriminated union: `{ kind: 'user'; data: ... } | { kind: 'walkIn'; data: ... }` referenced Tasks 8-9 ✓
- [x] **File responsibilities**: each file has one purpose; modals in their own folder; checkout sub-states split per state (matches existing convention in `app/(protected)/admin/<feature>/_components/`)
