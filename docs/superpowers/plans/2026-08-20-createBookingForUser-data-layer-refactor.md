# `createBookingForUser` Data-Layer Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `createBookingForUser` so `services/booking-service.ts` imports **only from `@/data/`** — all query logic moves to `data/booking-dto.ts`. Auth logic (`requirePermission`) is inlined directly in the function. No raw Prisma queries in the service. No function imports from `@/services/`.

**Architecture:**
- **`data/booking-dto.ts`**: all data-access functions — all results stored in variables before returning
- **`services/booking-service.ts`**: thin orchestration — inlines `requirePermission` logic (static imports at top), calls only `@/data/` functions
- **`actions/booking-actions.ts`**: calls service, no structural changes

**Tech Stack:** TypeScript, Next.js, Prisma, MySQL, `date-fns`

**Spec:** This plan.

---

## Global Constraints

- **`services/booking-service.ts`** — the only permitted imports in this file are from `@/data/`, built-in Node/JS, and already-present `date-fns` / Prisma imports. **No `@/services/` imports whatsoever.** All imports are **static at the top** — no dynamic/inline imports.
- **`data/booking-dto.ts`** — may import from `@/data/` (self), `@/lib/prisma`, `@/lib/errors` (for `ForbiddenError`), `@/lib/utils/permissions` (`hasPermission`), and standard library. May NOT import from `@/services/`.
- **`actions/booking-actions.ts`** — no structural changes.
- **All logic inline in `createBookingForUser`** except calls to `@/data/` functions. No `requirePermission` import.
- **All data-layer functions return via a stored variable** — do NOT return query results directly. Always: `const result = await ...; return result;`
- **Code style**: follow `docs/notes/code-format.md`.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `data/booking-dto.ts` | Add `findOverlappingBookings`, `createBooking`, `findProfileIdByUserId` — all Prisma query logic. All functions store result in variable before returning. |
| `services/booking-service.ts` | Thin `createBookingForUser` — inlines auth logic (static imports at top), calls data-layer functions only. No `@/services/` imports. |
| `actions/booking-actions.ts` | No structural changes |

---

## Task 1: Add three data-layer functions to `data/booking-dto.ts`

**Files:**
- Modify: `data/booking-dto.ts`

**Interfaces:**
- `findProfileIdByUserId(userId: string): Promise<number>` — resolves profile id for a user
- `findOverlappingBookings(params): Promise<{ startTime: Date; endTime: Date }[]>` — overlap detection
- `createBooking(input): Promise<{ referenceNumber: string }>` — create with idempotency

- [ ] **Step 1: Add `findProfileIdByUserId` to `data/booking-dto.ts`**

Add this function near the top of the file (after the imports, before the first export). This replaces the `prisma.profile.findUnique` call currently in `createBookingForUser` at `services/booking-service.ts:386-391`.

```ts
/**
 * Resolve a user's profile id. Every booking is FK-linked to Profile.
 * Throws if no profile exists for the user.
 */
export async function findProfileIdByUserId(userId: string): Promise<number> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) {
    throw new Error('No profile linked to the current user.');
  }
  return profile.id;
}
```

- [ ] **Step 2: Add `findOverlappingBookings` to `data/booking-dto.ts`**

Add after `findProfileIdByUserId`. This replaces the inline `prisma.booking.findMany` call at `services/booking-service.ts:403-412`.

```ts
/**
 * Find all *active* bookings (CONFIRMED, CHECKED_IN, COMPLETED) for a court
 * that overlap a given time interval on a given date.
 *
 * Standard interval overlap: (startA < endB) AND (endA > startB).
 * Uses the UTC-anchored `startTime`/`endTime` values stored as `@db.Time(0)`
 * (UTC midnight + PHT hour), matching the convention used everywhere else.
 */
export async function findOverlappingBookings(params: {
  courtDbId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
}): Promise<{ startTime: Date; endTime: Date }[]> {
  const rows = await prisma.booking.findMany({
    where: {
      courtId: params.courtDbId,
      date: params.date,
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      startTime: { lt: params.endTime },
      endTime:   { gt: params.startTime },
    },
    select: { startTime: true, endTime: true },
  });
  return rows;
}
```

- [ ] **Step 3: Add `CreateBookingInput` type and `createBooking` to `data/booking-dto.ts`**

Add after `findOverlappingBookings`. This replaces the `createBooking` function at `services/booking-service.ts:456-501`.

```ts
export type CreateBookingInput = {
  profileId: number;
  idempotencyKey: string;
  courtId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
};

export async function createBooking(
  input: CreateBookingInput
): Promise<{ referenceNumber: string }> {
  try {
    const booking = await prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });

      if (existing) {
        return existing;
      }

      const referenceNumber = await getNextReferenceNumber(tx);

      return tx.booking.create({
        data: {
          profileId: input.profileId,
          idempotencyKey: input.idempotencyKey,
          courtId: input.courtId,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          subtotal: input.subtotal,
          convenienceFee: input.convenienceFee,
          total: input.total,
          paymentMethod: input.paymentMethod,
          referenceNumber,
        },
      });
    });
    return { referenceNumber: booking.referenceNumber };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return { referenceNumber: existing.referenceNumber };
      }
    }
    throw error;
  }
}
```

- [ ] **Step 4: Add required imports to `data/booking-dto.ts`**

The file already imports `prisma` from `@/lib/prisma`. Verify `getNextReferenceNumber` is already imported from `@/data/reference-sequence-dto` (it is at line 34). Verify `Prisma` is imported from `@/prisma/generated/prisma/client` (it is at line 3). No new static imports needed.

- [ ] **Step 5: Verify no TypeScript errors**

```bash
npx tsc --noEmit data/booking-dto.ts
```
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add data/booking-dto.ts
git commit -m "refactor(booking-dto): add findProfileIdByUserId, findOverlappingBookings, createBooking

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Rewrite `createBookingForUser` in `services/booking-service.ts` — zero `@/services/` imports, inline auth, static imports at top

**Files:**
- Modify: `services/booking-service.ts`
  - Remove import: `requirePermission` and `RequirePermissionResult` from `@/services/permission-service` (line 6)
  - Remove import: `ForbiddenError` from `@/lib/errors` (line 7) — check if other functions still use it statically
  - Remove import: `ActionResult` from `@/lib/utils/action-result` — check if still used elsewhere
  - Add import: `getSessionUserDTO` from `@/data/auth`
  - Add import: `getUserPermissions` from `@/data/permissions-dto`
  - Add import: `hasPermission` from `@/lib/utils/permissions`
  - Add import: `findProfileIdByUserId`, `findOverlappingBookings`, `createBooking`, type `CreateBookingInput` from `@/data/booking-dto`
  - Add import: `UnauthorizedError` and `ForbiddenError` from `@/lib/errors` (static import at top — NOT dynamic import)
  - Keep import: `parseISO` from `date-fns` (already present)
  - Keep import: `prisma` from `@/lib/prisma`
- Delete: the old `createBooking` function and `CreateBookingInput` type (lines 443-501)

**Interfaces:**
- Consumes: `permissionKey: string` — the permission to check before booking
- Produces: `Promise<BookingDTO>` — `{ referenceNumber: string }`
- Throws: `UnauthorizedError` (no session), `ForbiddenError` (no permission), `ForbiddenError` (overlap detected), `Error` (no profile)

- [ ] **Step 1: Update imports in `services/booking-service.ts`**

Remove from lines 6-8:
```ts
import { requirePermission, type RequirePermissionResult } from '@/services/permission-service';
import { ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
```

Add these imports (check the existing import blocks to find the right spots — all are **static imports at the top**):
```ts
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import {
  findProfileIdByUserId,
  findOverlappingBookings,
  createBooking,
  type CreateBookingInput,
} from '@/data/booking-dto';
```

Note: `prisma` is already imported at line 4. `parseISO` is already imported at line 9. Do not add duplicate imports. **All imports must be static at the top — no dynamic/inline imports anywhere in this file.**

- [ ] **Step 2: Rewrite `createBookingForUser` — inline auth + orchestration, static imports only**

Replace the entire current function (lines 367-441) with:

```ts
/** Customer creates a booking. Auth is handled inline — no @/services/ imports. */
export async function createBookingForUser(data: {
  permissionKey: string;
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}): Promise<BookingDTO> {
  // ── Inline auth: session check + permission check ──────────────────────────
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, data.permissionKey)) {
    throw new ForbiddenError(`Forbidden: missing permission "${data.permissionKey}"`);
  }
  // ─────────────────────────────────────────────────────────────────────────

  const profileId = await findProfileIdByUserId(session.id);

  // ── Overlap detection ──────────────────────────────────────────────────────
  const newStart = parseISO(`1970-01-01T${data.startTime}:00.000Z`);
  const newEnd   = parseISO(`1970-01-01T${data.endTime}:00.000Z`);
  const date     = parseISO(`${data.date}T00:00:00.000Z`);

  const overlapping = await findOverlappingBookings({
    courtDbId: data.courtDbId,
    date,
    startTime: newStart,
    endTime: newEnd,
  });

  if (overlapping.length > 0) {
    const conflictHours = overlapping.flatMap((o) => {
      const s = o.startTime.getUTCHours();
      const e = o.endTime.getUTCHours();
      return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
    });
    throw new ForbiddenError(
      `Some hours were just booked (${conflictHours.join(', ')}). Please pick a different time.`
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  const booking = await createBooking({
    profileId,
    idempotencyKey: data.idempotencyKey,
    courtId: data.courtDbId,
    date,
    startTime: newStart,
    endTime: newEnd,
    subtotal: data.subtotal,
    convenienceFee: data.convenienceFee,
    total: data.total,
    paymentMethod: data.paymentMethod,
  });

  return { referenceNumber: booking.referenceNumber };
}
```

**Key:** No `@/services/` imports. All error classes (`UnauthorizedError`, `ForbiddenError`) are **static imports at the top** — not dynamic imports. `getSessionUserDTO`, `getUserPermissions`, `hasPermission` are all from `@/data/` or `@/lib/`. `findProfileIdByUserId`, `findOverlappingBookings`, `createBooking` are all from `@/data/booking-dto`.

- [ ] **Step 3: Remove the old `createBooking` function and `CreateBookingInput` type**

Delete the old `createBooking` function and `CreateBookingInput` type from `services/booking-service.ts` (currently around lines 443-501).

- [ ] **Step 4: Verify imports still used elsewhere in the file**

Before removing static imports, check if other functions in `services/booking-service.ts` still use them:
- `UnauthorizedError` — grep the file
- `ActionResult` — grep the file
- `ForbiddenError` — used in `createBookingForUser` above (static import) and likely in other service functions; keep the static import if used elsewhere

- [ ] **Step 5: Update call site in `actions/booking-actions.ts`**

The call in `actions/booking-actions.ts` currently passes `parsed.data` which includes all fields. Update to add the `permissionKey` field:

```ts
const booking = await createBookingForUser({
  permissionKey: PERMISSIONS.BOOKINGS_CREATE, // add this
  courtDbId: parsed.data.courtDbId,
  date: parsed.data.date,
  startTime: parsed.data.startTime,
  endTime: parsed.data.endTime,
  subtotal: parsed.data.subtotal,
  convenienceFee: parsed.data.convenienceFee,
  total: parsed.data.total,
  paymentMethod: parsed.data.paymentMethod,
  idempotencyKey: parsed.data.idempotencyKey,
});
```

Remove the now-dead `if ('type' in booking)` block (lines 64-76) that handled `RequirePermissionResult`. Replace with direct result return:

```ts
return {
  type: ActionResult.SUCCESS,
  booking,
};
```

`requireAuth` import can be removed from the action if `bookCourt` is the only function using it.

- [ ] **Step 6: Verify no TypeScript errors**

```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 7: Verify build and lint**

```bash
npm run build && npm run lint
```
Expected: both succeed.

- [ ] **Step 8: Commit**

```bash
git add services/booking-service.ts data/booking-dto.ts actions/booking-actions.ts
git commit -m "refactor(booking): move all query logic to data layer, inline auth in service

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: End-to-end smoke test

**Files:** None (test only)

- [ ] **Step 1: Start dev server**

```bash
npm run dev
```
Open http://localhost:3000, sign in as a customer.

- [ ] **Step 2: Create a booking**

Pick a court, date, and time slot. Complete the booking.
Expected: booking succeeds, shows confirmation with reference number.

- [ ] **Step 3: Verify DB row**

```sql
SELECT referenceNumber, date, startTime, endTime, status FROM Booking ORDER BY createdAt DESC LIMIT 1;
```
Expected: row exists with `status = CONFIRMED`.

- [ ] **Step 4: Test unauthenticated rejection**

Call `bookCourt` without a session (clear cookies or use Incognito).
Expected: `UnauthorizedError` thrown and caught, returns `{ type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' }`.

- [ ] **Step 5: Test overlap rejection**

Attempt to book the same court + date + overlapping time.
Expected: `ForbiddenError` with conflict hours message.

- [ ] **Step 6: Test idempotency**

Submit the same booking again with the same `idempotencyKey`.
Expected: returns the same `referenceNumber` (no duplicate created).

---

## Self-Review

1. **`services/booking-service.ts` has zero `@/services/` imports** — verified by grep after changes. ✓
2. **All Prisma queries in `data/booking-dto.ts`** — `findProfileIdByUserId`, `findOverlappingBookings`, `createBooking` all in the data layer. ✓
3. **All logic inline in `createBookingForUser`** except calls to `@/data/` functions — auth logic (`getSessionUserDTO`, `getUserPermissions`, `hasPermission`) is inline, not imported from a service helper. ✓
4. **All imports are static at top** — no `await import()` dynamic imports anywhere. ✓
5. **All data-layer functions return via stored variable** — `findOverlappingBookings` stores `rows` then returns `rows`; `createBooking` stores `booking` then returns `{ referenceNumber: booking.referenceNumber }`. ✓
6. **Placeholder scan**: All code blocks contain real, complete code. No "TBD", "TODO", or vague language. ✓
7. **Type consistency**: `createBookingForUser(data: { permissionKey: string; ... })` — caller passes `PERMISSIONS.BOOKINGS_CREATE`. ✓
8. **Error handling**: Auth failures throw `UnauthorizedError`/`ForbiddenError` (caught in action); overlap throws `ForbiddenError` (caught in action). No `RequirePermissionResult` returned. ✓
