# Migrate PHT math to `@date-fns/tz` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the manual PHT offset math (`+8h`, `mod 24`, `DATE_FORMAT(date, '%Y-%m-%d')`) with `@date-fns/tz`'s `TZDate` so all date/time arithmetic runs natively in `Asia/Manila`. Centralize the timezone identifier in `constants/timezone.ts`.

**Architecture:**
1. Add a single source of truth for the venue timezone in `constants/timezone.ts`
2. Install `@date-fns/tz`
3. Rewrite the PHT helpers in `lib/cashier/sweep-expired-bookings.ts` using `TZDate` + the new constant
4. Simplify `findExpiredConfirmedBookingsByUserId` in `data/booking-dto.ts`

The downstream callers — `services/customer-dashboard-service.ts` and `app/(protected)/customer/page.tsx` — keep their signatures; they consume the new helpers.

**Tech Stack:** Next.js App Router, Prisma, date-fns v4, `@date-fns/tz`

**Spec:** None — greenfield migration.

---

## Why `@date-fns/tz`

The existing code does manual UTC→PHT math (`utcHour + 8`, `mod 24`) and uses MySQL `DATE_FORMAT` for date-only filtering. This works but is brittle around DST transitions and adds a second source of truth (TZ math in JS vs TZ math in SQL).

`@date-fns/tz` (v1.5.0, native ESM, supports `date-fns@4`) gives us:
- `TZDate.tz("Asia/Manila")` → a `Date`-like instance whose components are PHT-local
- `.getFullYear()`, `.getMonth()`, `.getDate()` → PHT calendar
- `.getHours()`, `.getMinutes()` → PHT time-of-day
- No `+8`/`mod 24` arithmetic

**Why `constants/timezone.ts`:** The codebase convention (per `constants/routes.ts`) is one file per concern in the `constants/` folder, no subfolders. Putting `VENUE_TZ` in a single file gives every module a single import for "what timezone is this venue in" — including future consumers (e.g. cashier pages, scheduling) that may want the same constant.

**Verified API from `package/README.md` (npm tarball inspection):**

```ts
import { TZDate } from "@date-fns/tz";

// current instant in PHT
const now = TZDate.tz("Asia/Manila");

// from a specific timestamp
const phtFromUtc = new TZDate(1734566400000, "Asia/Manila");
```

---

## Scope

| File | Change |
|---|---|
| `constants/timezone.ts` | **Create** — `VENUE_TZ = "Asia/Manila"` |
| `package.json` | add `@date-fns/tz` dependency |
| `lib/cashier/sweep-expired-bookings.ts` | rewrite `todayInVenueTz`, `buildPhtMidnightUtc`, `nowPhtTimeString` using `TZDate` + `VENUE_TZ` |
| `data/booking-dto.ts` | `findExpiredConfirmedBookingsByUserId` — simplify `isPhtTimeBefore` using `TZDate` |
| `services/customer-dashboard-service.ts` | unchanged (calls `findExpiredConfirmedBookingsByUserId`) |
| `app/(protected)/customer/page.tsx` | unchanged (consumes the service) |

The dashboard page is the entry point that surfaces this work — when its data fetch runs, the auto-flip triggers, and any past "Next Booking" is now handled by code that uses a single shared `VENUE_TZ` constant and `@date-fns/tz`.

---

## Task 1: Add `VENUE_TZ` constant

**Files:**
- Create: `constants/timezone.ts`

**Why:** Single source of truth for the venue timezone, matches the `constants/<topic>.ts` convention used by `constants/routes.ts`, `constants/booking.ts`, etc.

**Implementation:**

```ts
/**
 * Venue timezone constants for the booking-website app.
 *
 * Single source of truth for "what timezone does this venue live in".
 * All PHT-aware code imports `VENUE_TZ` instead of hard-coding
 * "Asia/Manila" — so a future multi-venue fork only edits this file.
 */

/** IANA timezone identifier for the venue (Philippine Time, UTC+8). */
export const VENUE_TZ = 'Asia/Manila';
```

Commit message: `feat(constants): add VENUE_TZ single source of truth`

---

## Task 2: Install `@date-fns/tz`

**Files:**
- Modify: `package.json`

**Why:** The library isn't currently in `dependencies` (`date-fns@4.4.0` is, but not the TZ extension).

**Steps:**

- [ ] **Step 1: Install the package**

```bash
npm install @date-fns/tz
```

Expected: `package.json` gains `"@date-fns/tz": "^1.5.0"` (or current).

- [ ] **Step 2: Verify import works**

```ts
// in a tsx scratch file, or via `node -e`:
import { TZDate } from '@date-fns/tz';
import { VENUE_TZ } from './constants/timezone';
const now = TZDate.tz(VENUE_TZ);
console.log(now.getHours()); // PHT hour
```

Commit message: `chore: install @date-fns/tz for native PHT support`

---

## Task 3: Rewrite PHT helpers in `sweep-expired-bookings.ts`

**Files:**
- Modify: `lib/cashier/sweep-expired-bookings.ts:5-34, 102-113`

**Interface (unchanged):**
- `todayInVenueTz(): string` → `"yyyy-MM-dd"` in PHT
- `buildPhtMidnightUtc(ymd: string): Date` → `Date` representing PHT midnight
- `nowPhtTimeString(): string` → `"HH:mm:ss"` in PHT

**Implementation:**

```ts
import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { VENUE_TZ } from '@/constants/timezone';

export function todayInVenueTz(): string {
  return format(TZDate.tz(VENUE_TZ), 'yyyy-MM-dd');
}

export function buildPhtMidnightUtc(ymd: string): Date {
  // Interpret "yyyy-MM-dd" as PHT midnight, return the equivalent UTC Date
  // (Prisma's `date: { lt: todayDate }` compares against a UTC instant).
  return new TZDate(`${ymd}T00:00:00`, VENUE_TZ);
}

export function nowPhtTimeString(): string {
  return format(TZDate.tz(VENUE_TZ), 'HH:mm:ss');
}
```

**Notes:**
- `date-fns@4` `format()` is timezone-aware when given a `TZDate` — no manual `padStart`/`+1` math.
- `buildPhtMidnightUtc` returns a `TZDate` which Prisma serializes as a UTC instant via `getTime()`.
- `VENUE_TZ_OFFSET_MINUTES` import becomes unused by these helpers; check whether it's used elsewhere in the file before removing the import.

**Verification (after this task):**

```bash
# manual check from a node REPL inside the project:
node -e "console.log(new Date().toISOString(), 'vs PHT:', new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' }))"
```

The two outputs should describe the same wall-clock moment.

Commit message: `refactor(time): rewrite PHT helpers with @date-fns/tz + VENUE_TZ`

---

## Task 4: Simplify `findExpiredConfirmedBookingsByUserId` in `data/booking-dto.ts`

**Files:**
- Modify: `data/booking-dto.ts:381-410` (the two-leg query + `isPhtTimeBefore` helper)

**Why:** With `TZDate`, today's calendar day is unambiguously `yyyy-MM-dd` PHT. The JS-side `isPhtTimeBefore` becomes a seconds-since-PHT-midnight integer compare.

**Implementation:**

```ts
import { TZDate } from '@date-fns/tz';
import { VENUE_TZ } from '@/constants/timezone';

export async function findExpiredConfirmedBookingsByUserId(
  userId: string
): Promise<{ id: string }[]> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  const nowPhtTime = nowPhtTimeString();

  // Leg 1: past-dated rows — Prisma handles DATE comparison directly
  const pastRows = await prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      profile: { userId },
      date: { lt: todayDate },
    },
    select: { id: true },
  });

  // Leg 2: today's rows past endTime — fetch today's bookings, filter in JS
  const todayRows: { id: string; endTime: Date }[] =
    await prisma.$queryRaw`
      SELECT id, endTime
      FROM booking
      WHERE DATE_FORMAT(date, '%Y-%m-%d') = ${todayYmd}
        AND status = 'CONFIRMED'
        AND profileId IN (
          SELECT id FROM profile WHERE userId = ${userId}
        )`;

  const todayExpired = todayRows
    .filter((b) => isPhtTimeBefore(b.endTime, nowPhtTime))
    .map((b) => b.id);

  return [
    ...pastRows,
    ...todayExpired.map((id) => ({ id })),
  ];
}

/**
 * Returns true when timeA (Date with UTC fields = PHT hour) is before
 * timeB ("HH:mm:ss" PHT string). Both sides formatted via date-fns and
 * compared as seconds-since-PHT-midnight.
 */
function isPhtTimeBefore(timeA: Date, timeB: string): boolean {
  const a = format(new TZDate(timeA.getTime(), VENUE_TZ), 'HH:mm:ss');
  return secondsOfDay(a) < secondsOfDay(timeB);
}

function secondsOfDay(hms: string): number {
  const [h, m, s] = hms.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}
```

Commit message: `refactor(booking): use @date-fns/tz in findExpiredConfirmedBookingsByUserId`

---

## Task 5: Verify dashboard loads end-to-end

**Files:**
- Test: `app/(protected)/customer/page.tsx` (manual — this is the page that consumes the change)

**Manual smoke test:**

1. `npm run dev`
2. Sign in as a customer with at least one past-dated `CONFIRMED` booking (or create one via the cashier flow).
3. Navigate to `/customer`. The "Next Booking" card should:
   - Either show the next future CONFIRMED booking (not the past one), or
   - Show the empty state.
4. Query MySQL: `SELECT id, status FROM booking WHERE id = '<past-booking-id>'` — should now be `NO_SHOW`.
5. Reload `/customer` — confirm no errors in the dev console (`mcp__next-devtools__nextjs_call get_errors`).

Commit message: _(none — verification only)_

---

## Self-Review Checklist

- [ ] `constants/timezone.ts` exports `VENUE_TZ = "Asia/Manila"`
- [ ] `@date-fns/tz` listed in `package.json`
- [ ] `todayInVenueTz`, `buildPhtMidnightUtc`, `nowPhtTimeString` use `TZDate.tz(VENUE_TZ)` and import from `@/constants/timezone`
- [ ] No `+8`/`mod 24` arithmetic remains in `sweep-expired-bookings.ts`
- [ ] `findExpiredConfirmedBookingsByUserId` still returns `Promise<{ id: string }[]>`
- [ ] `isPhtTimeBefore` uses `format(new TZDate(...), 'HH:mm:ss')` + integer seconds compare
- [ ] `/customer` dashboard renders with no Next.js runtime errors
- [ ] Past-dated CONFIRMED bookings for the test user get flipped to `NO_SHOW` on first dashboard load

---

## Risks

- **`@date-fns/tz` bundle size:** v1.5.0 is ~1.7 KB (TZDate) or ~1.3 KB (TZDateMini) minified. Negligible.
- **Other consumers of the helpers:** `data/booking-dto.ts` already imports them — the signatures are unchanged so callers don't need to update.
- **MySQL session timezone:** unchanged — the `DATE_FORMAT` query in Leg 2 still relies on MySQL's stored `date` column being a wall-clock PHT date (which is the existing convention).
