# `createBookingForUser` date-fns `parseISO` Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three literal `new Date(...)` UTC-anchor constructions inside `services/booking-service.ts::createBookingForUser` with `parseISO(...)` from `date-fns` — kept inline as locals within the function (no helper extraction, no new files).

**Architecture:** Add a single import for `parseISO` from the already-installed `date-fns` package. Rewrite the three `new Date(\`...Z\`)` literals as `parseISO(\`...Z\`)` — identical UTC instants produced. All construction stays inline in the function body, matching the inline-date-construction pattern at `data/booking-dto.ts:441-444` where `parseISO` is already used against `1970-01-01` + `HH:mm:ss` strings.

**Tech Stack:** TypeScript, Next.js, `date-fns` (already a dep — used at `data/booking-dto.ts:7,441-444`), Prisma, MySQL.

**Spec:** This file. No external spec.

## Global Constraints

- **Imports**: the only new import in `services/booking-service.ts` is `parseISO` from `date-fns`. No other imports added; no `lib/*`, no `data/*`, no `@date-fns/tz`, no helpers.
- **No new exports** anywhere.
- **No new helper functions** defined anywhere — construction stays inline within `createBookingForUser`.
- **Semantics preserved**: identical UTC instants. UTC-midnight anchor for `date` (`@db.Date` truncates the JS Date to the UTC date portion); UTC-midnight + PHT hour for `startTime`/`endTime` (matches stored `@db.Time(0)` convention).
- **Scope**: only `services/booking-service.ts::createBookingForUser`. Cashier path at `actions/cashier-booking-actions.ts:251` is explicitly out of scope.
- **Code style**: follow `docs/notes/code-format.md`.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `services/booking-service.ts` | Add one `parseISO` import; replace three inline `new Date(...)` literals inside `createBookingForUser` with `parseISO(...)` calls. |

No other files touched. No new files.

---

## Task 1: Switch to `parseISO` for the three inline date locals in `createBookingForUser`

**Files:**
- Modify: `services/booking-service.ts` — add one import (within the existing import block); replace lines 399-401 inside `createBookingForUser`.

- [ ] **Step 1: Add the `parseISO` import**

In the existing import block at the top of `services/booking-service.ts`, add a new `date-fns` import next to any existing `date-fns` import (or add a fresh one if none exists). Final shape (adapt to whatever is already present):

```ts
import { parseISO } from 'date-fns';
```

Note: if the file already imports other `date-fns` symbols, fold `parseISO` into the same import — do not add a duplicate `from 'date-fns'` line.

- [ ] **Step 2: Replace the three `new Date(...)` lines with `parseISO(...)`**

Inside `createBookingForUser`, replace the three `new Date(...)` lines (current 399-401):

```ts
  const utcStart = new Date(`1970-01-01T${data.startTime}:00.000Z`);
  const utcEnd   = new Date(`1970-01-01T${data.endTime}:00.000Z`);
  const utcDate  = new Date(`${data.date}T00:00:00.000Z`);
```

with:

```ts
  const utcStart = parseISO(`1970-01-01T${data.startTime}:00.000Z`);
  const utcEnd   = parseISO(`1970-01-01T${data.endTime}:00.000Z`);
  const utcDate  = parseISO(`${data.date}T00:00:00.000Z`);
```

The surrounding comment block (lines 393-398) explaining UTC-midnight intent stays unchanged — the *semantics* are preserved; only the *constructor* changes.

- [ ] **Step 3: Verify no leftover `new Date(` in `createBookingForUser`'s date block**

Run:
```bash
grep -n "new Date(" services/booking-service.ts
```
Expected: existing `new Date()` references in OTHER parts of the file may remain (e.g., `data/booking-dto.ts:867` uses `new Date()`, but those are in a different file). Inside `createBookingForUser`'s date block (the three lines you just edited), only `parseISO(...)` should appear. Spot-check by reading lines 393-410.

- [ ] **Step 4: Verify type-check and lint pass**

Run:
```bash
npm run build
npm run lint
```
Expected: both succeed with no new errors or warnings.

- [ ] **Step 5: Smoke-test the customer booking flow**

Run the dev server: `npm run dev`.

Open `http://localhost:3000`, sign in as a customer, pick a court, select a date and time slot, complete the booking. The booking should succeed with identical user-facing behavior.

Verify the inserted row in MySQL:
```sql
SELECT referenceNumber, date, startTime, endTime FROM Booking ORDER BY createdAt DESC LIMIT 1;
```
Expected:
- `date` = the selected calendar day as `YYYY-MM-DD` (UTC midnight truncated by `@db.Date`).
- `startTime` = `1970-01-01T<HH>:00:00.000Z` (UTC midnight + PHT hour).
- `endTime` = `1970-01-01T<HH+duration>:00:00.000Z`.

- [ ] **Step 6: Verify overlap-rejection behavior is unchanged**

With the same court + date, attempt a booking that overlaps the one created in Step 5.

Expected: `ForbiddenError` thrown with the same conflict-hours listing as before the refactor. PHT-anchored hours should match the row from Step 5.

- [ ] **Step 7: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking): use date-fns parseISO for inline date locals in createBookingForUser"
```

---

## Self-Review

1. **Spec coverage**: User constraint "use package date-fns instead of new Date, make it within createBookingForUser" — satisfied. Task 1 imports `parseISO` from `date-fns` and uses it inline. No helper extracted, no new file, no new export. ✓
2. **Placeholder scan**: All code blocks contain real code. No "TBD", "implement later", or vague language. ✓
3. **Type consistency**: `parseISO(dateString: string): Date` — same return type as `new Date(...)`. Downstream `where` clause uses `Date` fields (no drift). ✓
4. **Semantic equivalence**: `new Date(\`YYYY-MM-DDTHH:mm:ss.000Z\`)` and `parseISO(\`YYYY-MM-DDTHH:mm:ss.000Z\`)` both produce the same UTC instant for ISO strings with explicit `Z`. The 24h/overlap query results are therefore identical. ✓
5. **No scope creep**: Cashier path at `actions/cashier-booking-actions.ts:251`, `data/booking-dto.ts`, `data/dto-helpers.ts` are all explicitly out of scope. ✓
