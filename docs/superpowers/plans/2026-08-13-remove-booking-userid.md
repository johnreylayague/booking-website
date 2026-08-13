# Remove `Booking.userId` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop the `Booking.userId` column and all related call sites, replacing ownership queries with `Booking.profile.userId` joins. Clean up dead `'self'` placeholders in cashier check-in / no-show actions.

**Architecture:** Single-file schema migration (`prisma/migrations/20260813000001_drop_booking_user_id/migration.sql`) drops the column, its index, and the FK. Subsequent tasks update server-side call sites to join through `profile` (where ownership is needed) or drop unused parameters (where the column was dead code). Regenerate the Prisma client at the end.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript.

## Global Constraints

- **MariaDB schema**: All schema changes go through `prisma/migrations/<timestamp>_<name>/migration.sql`. Project convention is hand-written SQL files (see `20260813000000_slot_based_operating_hours/migration.sql`).
- **Prisma client regeneration**: After every schema change, run `npx prisma generate` to refresh `prisma/generated/prisma/`.
- **FK index naming**: Match existing pattern (`<table>_<col>_fkey`), e.g. `booking_userId_fkey`.
- **No breaking changes for online customers**: After the migration, `findCustomerBookings` must still return only the user's own bookings. The replacement query `where: { profile: { userId } }` matches this contract.
- **POS bookings unaffected**: Walk-in bookings have `profileId` set but `profile.userId` is NULL. After the migration, the cashier Online tab still filters by `customerEmail !== null` (it never queried `Booking.userId` directly).
- **No source-of-truth change for tests/dev seed**: `prisma/seed.ts` and `prisma/court-seed.ts` do NOT write `Booking.userId`, so they need no updates.
- **Existing patterns**: Use existing `prisma/seed.ts` style for SQL; match existing migration comment tone (terse, explains the why in 2-3 lines).

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `prisma/schema.prisma` | Modify | Drop `userId`, drop `user` relation, drop `@@index([userId])` on Booking |
| `prisma/migrations/20260813000001_drop_booking_user_id/migration.sql` | Create | Drop column, index, FK on `booking` table |
| `prisma/generated/prisma/*` | Regenerated | Prisma client (no manual edits) |
| `data/booking-dto.ts` | Modify | Replace `where: { userId }` with `where: { profile: { userId } }`; replace ownership check `row.userId !== userId` with `row.profile?.userId !== userId`. Delete unused `findCustomerBookingsByStatus`. |
| `services/booking-service.ts` | Modify | Drop `userId` from `createBooking` write; remove `userId` from `checkInBooking` / `markNoShow` signatures; update call site `createBookingForUser` accordingly. |
| `actions/cashier-booking-actions.ts` | Modify | Drop `userId` from `checkInBookingAction` / `markBookingNoShowAction` signatures (or keep as optional/derived from session). |
| `app/(protected)/cashier/bookings/_components/check-in-button.tsx` | Modify | Drop `userId: 'self'` payload field. |
| `app/(protected)/cashier/bookings/_components/no-show-button.tsx` | Modify | Drop `userId: 'self'` payload field. |
| `actions/booking-actions.ts` | Verify only | `cancelBookingForUser` still uses `userId` for ownership — but it joins through `findCustomerBookingByRef` which we update. The action signature is unchanged. |
| `app/(protected)/cashier/bookings/page.tsx` | Verify only | Online tab filters by `customerEmail !== null` — not affected. |

---

### Task 1: Drop `Booking.userId` from `prisma/schema.prisma`

**Files:**
- Modify: `prisma/schema.prisma:Booking` model

**Interfaces:**
- Consumes: Current `Booking.userId String?` field, `user User? @relation(...)` field, `@@index([userId], map: "booking_userId_fkey")` index.
- Produces: Schema with `userId` removed, `user` relation removed, `@@index([userId])` removed. Prisma model is now `Booking.profileId`-only for ownership.

- [ ] **Step 1: Read current `Booking` model**

Run: `grep -A 35 "^model Booking " prisma/schema.prisma`

- [ ] **Step 2: Remove the `userId` field, the `user` relation, and the userId index**

In `prisma/schema.prisma`, in the `Booking` model, delete:
- The line `userId           String?`
- The line `user    User?   @relation(fields: [userId], references: [id])`
- The `@@index([userId], map: "booking_userId_fkey")` line

The model should retain `profile Profile @relation(...)` and `@@index([profileId])`.

- [ ] **Step 3: Verify schema parses**

Run: `npx prisma validate`

Expected: schema is valid; only the Booking model changed.

- [ ] **Step 4: Commit the schema edit (no client regen yet — that lands with Task 2)**

```bash
git add prisma/schema.prisma
git commit -m "chore(schema): drop booking.userId field"
```

---

### Task 2: Write the migration SQL

**Files:**
- Create: `prisma/migrations/20260813000001_drop_booking_user_id/migration.sql`

**Interfaces:**
- Consumes: MariaDB has `booking.userId VARCHAR(191) NULL`, index `booking_userId_fkey`, FK `booking_userId_fkey`. No other table references `booking.userId` (verified by the existing plan's audit).
- Produces: MariaDB without the column, index, and FK.

- [ ] **Step 1: Create the migration directory**

Run:
```bash
mkdir -p prisma/migrations/20260813000001_drop_booking_user_id
```

- [ ] **Step 2: Write the migration SQL**

Create `prisma/migrations/20260813000001_drop_booking_user_id/migration.sql` with this exact content:

```sql
-- Drop booking.userId
-- The column was added in 20260811060000_restore_booking_user_id to keep
-- the customer self-cancel path simple. We now route ownership through
-- Booking.profile.userId (Profile.userId is unique and nullable; walk-ins
-- have NULL). The cashier Online tab already filters by customerEmail, not
-- booking.userId, so this drop is transparent to the UI.

-- DropForeignKey
ALTER TABLE `booking` DROP FOREIGN KEY `booking_userId_fkey`;

-- DropIndex
DROP INDEX `booking_userId_fkey` ON `booking`;

-- DropColumn
ALTER TABLE `booking` DROP COLUMN `userId`;
```

- [ ] **Step 3: Commit the migration SQL**

```bash
git add prisma/migrations/20260813000001_drop_booking_user_id/migration.sql
git commit -m "chore(schema): drop booking.userId migration"
```

---

### Task 3: Regenerate the Prisma client

**Files:**
- Regenerated: `prisma/generated/prisma/*` (no manual edits)

- [ ] **Step 1: Regenerate**

Run: `npx prisma generate`

Expected: regenerates client types; `Booking` no longer has a `userId` field.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`

Expected: **expected errors** at:
- `data/booking-dto.ts:264` — `where: { userId }` no longer valid
- `data/booking-dto.ts:295` — `where: { userId, status: { in: statuses } }` no longer valid
- `data/booking-dto.ts:331` — `row.userId` no longer a property
- `services/booking-service.ts:370` — `userId: input.userId` write rejected
- `services/booking-service.ts:451, 493` — `userId: string` parameter unused (compiles, but the parameter is dead)
- `actions/cashier-booking-actions.ts:425, 454` — `input.userId` references
- `app/(protected)/cashier/bookings/_components/check-in-button.tsx:42` — `userId: 'self'` payload rejected
- `app/(protected)/cashier/bookings/_components/no-show-button.tsx:40` — same

If you see fewer errors, the change is incomplete; if you see more, you've broken something else.

- [ ] **Step 3: Commit the regenerated client**

```bash
git add prisma/generated/prisma/
git commit -m "chore(prisma): regenerate client without booking.userId"
```

---

### Task 4: Update `data/booking-dto.ts` ownership queries

**Files:**
- Modify: `data/booking-dto.ts:260-285` (`findCustomerBookings`), `:290-315` (`findCustomerBookingsByStatus`), `:323-345` (`findCustomerBookingByRef`)

**Interfaces:**
- Consumes: Current signatures `findCustomerBookings(userId: string)`, `findCustomerBookingsByStatus(userId: string, statuses)`, `findCustomerBookingByRef(referenceNumber, userId)`.
- Produces: Same signatures, but queries route through `profile.userId` instead of `booking.userId`.

- [ ] **Step 1: Update `findCustomerBookings`**

In `data/booking-dto.ts`, replace the body of `findCustomerBookings` (lines 260-284) so the Prisma `where` clause becomes:

```ts
where: { profile: { userId } },
```

Keep the `orderBy`, `include`, and the `.map(...)` unchanged.

- [ ] **Step 2: Update `findCustomerBookingByRef` ownership check**

In `data/booking-dto.ts:331`, replace:
```ts
if (!row || row.userId !== userId) return null;
```
with:
```ts
if (!row || row.profile?.userId !== userId) return null;
```

Add `profile: { select: { userId: true } }` to the `include` clause on the `findUnique` (around line 328-330).

- [ ] **Step 3: Delete `findCustomerBookingsByStatus`**

This function has no callers in current source (verified). Delete the entire function block (lines 286-315). Also delete any import it requires if those imports become unused after deletion.

- [ ] **Step 4: Verify with typecheck**

Run: `npx tsc --noEmit`

Expected: errors at `data/booking-dto.ts` should be gone. Other expected errors (services, actions, components) remain.

- [ ] **Step 5: Commit**

```bash
git add data/booking-dto.ts
git commit -m "refactor(booking-dto): route ownership through profile.userId"
```

---

### Task 5: Update `services/booking-service.ts` write path

**Files:**
- Modify: `services/booking-service.ts:340-383` (`createBooking` input type and create call), `:451-484` (`checkInBooking` signature), `:493-525` (`markNoShow` signature)

**Interfaces:**
- Consumes: Current `createBooking` writes `userId: input.userId`; `checkInBooking`/`markNoShow` accept `{ userId: string; referenceNumber: string }` but never read `userId`.
- Produces: `createBooking` writes only `profileId` (no `userId`). `checkInBooking`/`markNoShow` no longer require `userId` in the input — drop the field.

- [ ] **Step 1: Update `createBooking` write**

In `services/booking-service.ts` around line 370, remove the line:
```ts
userId: input.userId,
```

from the `tx.booking.create({ data: {...} })` block. Keep `profileId: input.profileId` and `idempotencyKey: input.idempotencyKey` and all other fields unchanged.

- [ ] **Step 2: Drop `userId` from `checkInBooking` signature**

In `services/booking-service.ts:451-454`, change:
```ts
export async function checkInBooking(input: {
  userId: string;
  referenceNumber: string;
}): Promise<CashierBookingRowDTO> {
```
to:
```ts
export async function checkInBooking(input: {
  referenceNumber: string;
}): Promise<CashierBookingRowDTO> {
```

The body never referenced `input.userId`, so no body change.

- [ ] **Step 3: Drop `userId` from `markNoShow` signature**

Same change as Step 2 but for `markNoShow` at lines 493-496.

- [ ] **Step 4: Verify with typecheck**

Run: `npx tsc --noEmit`

Expected: errors in `services/booking-service.ts` should be gone. Other errors remain.

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking-service): drop userId from create and checkIn/NoShow"
```

---

### Task 6: Update `actions/cashier-booking-actions.ts` signatures

**Files:**
- Modify: `actions/cashier-booking-actions.ts:419-422` (`checkInBookingAction` input type), `:448-451` (`markBookingNoShowAction` input type)

**Interfaces:**
- Consumes: Current `checkInBookingAction({ referenceNumber; userId: string })` and `markBookingNoShowAction({ referenceNumber; userId: string })`.
- Produces: Both accept only `{ referenceNumber }`.

- [ ] **Step 1: Drop `userId` from `checkInBookingAction`**

In `actions/cashier-booking-actions.ts:419-422`, change:
```ts
export async function checkInBookingAction(input: {
  referenceNumber: string;
  userId: string;
}): Promise<WriteResult> {
```
to:
```ts
export async function checkInBookingAction(input: {
  referenceNumber: string;
}): Promise<WriteResult> {
```

Update the inner call (around line 425) to no longer pass `userId`:
```ts
const updated = await checkInBooking({
  referenceNumber: input.referenceNumber,
});
```

- [ ] **Step 2: Drop `userId` from `markBookingNoShowAction`**

Same shape as Step 1, applied at lines 448-456.

- [ ] **Step 3: Verify with typecheck**

Run: `npx tsc --noEmit`

Expected: errors in `actions/cashier-booking-actions.ts` should be gone. Other errors remain (components).

- [ ] **Step 4: Commit**

```bash
git add actions/cashier-booking-actions.ts
git commit -m "refactor(cashier-actions): drop userId from checkIn/NoShow actions"
```

---

### Task 7: Drop `'self'` placeholder from cashier booking buttons

**Files:**
- Modify: `app/(protected)/cashier/bookings/_components/check-in-button.tsx:42` (the payload object passed to `checkInBookingAction`)
- Modify: `app/(protected)/cashier/bookings/_components/no-show-button.tsx:40` (same)

**Interfaces:**
- Consumes: Both files currently pass `{ referenceNumber, userId: 'self' }` as the action payload.
- Produces: Both pass `{ referenceNumber }`.

- [ ] **Step 1: Read both button files**

Run:
```bash
grep -n "userId" app/\(protected\)/cashier/bookings/_components/check-in-button.tsx app/\(protected\)/cashier/bookings/_components/no-show-button.tsx
```

Confirm both pass `userId: 'self'`.

- [ ] **Step 2: Remove the `userId` field from `check-in-button.tsx`**

Delete the line `userId: 'self',` from the payload object. Keep `referenceNumber`.

- [ ] **Step 3: Remove the `userId` field from `no-show-button.tsx`**

Same change as Step 2.

- [ ] **Step 4: Verify typecheck is clean**

Run: `npx tsc --noEmit`

Expected: zero errors. The whole migration is now type-clean.

- [ ] **Step 5: Run lint**

Run: `npm run lint`

Expected: zero new errors. Pre-existing warnings (e.g. tailwind `!mb-0` style suggestion in `docs/superpowers/plans/2026-08-13-slot-based-operating-hours.md`) are unrelated.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/cashier/bookings/_components/check-in-button.tsx app/\(protected\)/cashier/bookings/_components/no-show-button.tsx
git commit -m "refactor(cashier-buttons): drop unused userId payload"
```

---

### Task 8: Apply migration to the dev database and verify

**Files:** none — DB-side only.

- [ ] **Step 1: Apply the migration**

Run: `npx prisma migrate deploy`

Expected: migration applies cleanly; `booking.userId`, `booking_userId_fkey` index, and FK are dropped.

- [ ] **Step 2: Verify the column is gone**

Run:
```bash
mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" -e "DESCRIBE booking;"
```

Expected output includes no `userId` column.

- [ ] **Step 3: Verify existing rows still load correctly via Prisma**

Run:
```bash
npx tsx -e "
import 'dotenv/config';
import { PrismaClient } from './prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: process.env.DB_HOST!, port: parseInt(process.env.DB_PORT ?? '3306', 10),
    user: process.env.DB_USER!, password: process.env.DB_PASSWORD!, database: process.env.DB_NAME!,
    connectionLimit: 5,
  }),
});
const n = await prisma.booking.count();
console.log('booking rows:', n);
await prisma.\$disconnect();
"
```

Expected: `booking rows: N` where N matches the pre-migration count (no data loss).

- [ ] **Step 4: Manual verification — customer self-cancel**

> **Manual step (USER):** Open a logged-in browser session at `/customer/bookings`, click Cancel on a booking. Expected: cancel succeeds.

If the session has expired, log in as a customer first.

- [ ] **Step 5: Manual verification — cashier check-in**

> **Manual step (USER):** Log in as cashier at `/cashier/bookings`, click Check-in on a CONFIRMED booking. Expected: status changes to CHECKED_IN, no 500 error.

- [ ] **Step 6: Manual verification — Online tab still filters correctly**

> **Manual step (USER):** Visit `/cashier/bookings?tab=online`. Expected: shows bookings where `customerEmail !== null` (i.e., registered customers). No JS errors.

---

## Self-Review

**1. Spec coverage:**
- Drop `Booking.userId` column ✓ Task 1 + Task 2
- Drop related index ✓ Task 2
- Drop related FK ✓ Task 2
- Replace ownership queries with `profile.userId` joins ✓ Task 4
- Drop dead `'self'` placeholders ✓ Task 6 + Task 7
- Verify cashier / customer flows still work ✓ Task 8

**2. Placeholder scan:** No `TBD`, `TODO`, or "implement later" markers. All code blocks contain real content.

**3. Type consistency:**
- `findCustomerBookings(userId: string)` signature unchanged in Task 4 ✓
- `findCustomerBookingByRef(referenceNumber, userId: string)` signature unchanged ✓
- `checkInBooking({ referenceNumber })` — Task 5 strips `userId`, Task 6 strips it from the action, Task 7 strips it from the button payload. All three layers consistent.
- `markNoShow({ referenceNumber })` — same pattern, consistent.
- `createBooking` write in Task 5 keeps `profileId` and `idempotencyKey`, drops only `userId`. ✓

No mismatches.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-remove-booking-userid.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?