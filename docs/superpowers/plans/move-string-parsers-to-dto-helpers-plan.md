# Move String Parsers to dto-helpers

## Objective

Per the user's clarification: **DTO files are for query functions only** — not for string-parsing utilities. The two `parseLocalDate` / `parseTimeOfDay` helpers currently living in `data/availability-dto.ts` move to `data/dto-helpers.ts` (the shared helpers file). The DTO mutations revert to accepting typed `Date` args; the service does the string→Date conversion using the shared helpers.

## Current Behavior

`data/availability-dto.ts:71-77` defines two local helpers (added in the previous plan's Step 8):

```ts
/** Parse a "yyyy-MM-dd" string into a local Date. */
function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(
    `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  );
}

/** Parse an "HH:mm" string into a UTC Date. */
function parseTimeOfDay(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}
```

These are used by `createBlockedSlotRecord` and `deleteBlockedSlotRecord` to convert input strings to typed `Date` before calling Prisma. The user's critique: **DTOs are for query only — string parsing is utility, belongs in `dto-helpers.ts`.**

## Approach

1. **Move** `parseLocalDate` and `parseTimeOfDay` to `data/dto-helpers.ts` as exported functions.
2. **Revert** the DTO mutations to their pre-refactor signature: accept `{ courtId, date: Date, time: Date }` (typed `Date` — Prisma's native type). The DTO becomes pure query, no string handling.
3. **Update** the service to import the parsers from `dto-helpers` and do the string→Date conversion before calling the DTO mutations.

This re-aligns the code with the user's strict rule: DTO = query functions only; helpers = utility (formatting, parsing, mappers); service = auth + orchestration + input/output boundary conversion.

## Affected Files

| File | Change |
|---|---|
| `data/dto-helpers.ts` | **Add** `parseLocalDate` and `parseTimeOfDay` as exported functions. |
| `data/availability-dto.ts` | **Remove** the local parser definitions. **Revert** `createBlockedSlotRecord` and `deleteBlockedSlotRecord` to accept typed `Date` args (no string handling). |
| `lib/services/availability-service.ts` | **Import** the parsers from `dto-helpers`. **Use** them in `createBlockedSlot` and `deleteBlockedSlot` to convert `dateStr`/`timeStr` to `Date` before calling the DTO mutations. |

## Code Changes

### Before / after — `data/dto-helpers.ts` (additions)

```ts
// (new exports, near the existing formatters)

// ─────────────────────────────────────────────────────────────────────────────
// String parsers
// ─────────────────────────────────────────────────────────────────────────────

/** Parse a "yyyy-MM-dd" string into a local Date. */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(
    `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  );
}

/** Parse an "HH:mm" string into a UTC Date. */
export function parseTimeOfDay(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}
```

### Before / after — `data/availability-dto.ts` (the DTO is query-only)

```ts
// before — parsers live in the DTO, mutations accept strings
function parseLocalDate(dateStr: string): Date { ... }   // ← removed
function parseTimeOfDay(timeStr: string): Date { ... }   // ← removed

export async function createBlockedSlotRecord(input: {
  courtId: number;
  dateStr: string;     // ← reverts to typed Date
  timeStr: string;     // ← reverts to typed Date
}): Promise<void> {
  await prisma.blockedSlot.create({
    data: {
      courtId: input.courtId,
      date: parseLocalDate(input.dateStr),    // ← parser call removed
      time: parseTimeOfDay(input.timeStr),    // ← parser call removed
    },
  });
}
```

```ts
// after — the DTO is query-only; mutations accept typed Date
export async function createBlockedSlotRecord(input: {
  courtId: number;
  date: Date;
  time: Date;
}): Promise<void> {
  await prisma.blockedSlot.create({
    data: input,
  });
}
```

`deleteBlockedSlotRecord` follows the same reversion.

### Before / after — `lib/services/availability-service.ts` (service does the conversion)

```ts
// before — service passes strings to the DTO; DTO does the parsing
import { ... } from '@/data/availability-dto';

export async function createBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  await createBlockedSlotRecord({ courtId, dateStr, timeStr });   // strings
}
```

```ts
// after — service imports the parsers and does the string→Date conversion
import { parseLocalDate, parseTimeOfDay } from '@/data/dto-helpers';
import { ... } from '@/data/availability-dto';

export async function createBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  await createBlockedSlotRecord({
    courtId,
    date: parseLocalDate(dateStr),                                  // service does the conversion
    time: parseTimeOfDay(timeStr),                                  // service does the conversion
  });
}
```

`deleteBlockedSlot` follows the same pattern.

## Steps

- [x] 1. **Added** `parseLocalDate` and `parseTimeOfDay` (exported) to `data/dto-helpers.ts`, in a new "String parsers" section right after the formatters.
- [x] 2. **Removed** the two local parser definitions from `data/availability-dto.ts`. **Reverted** `createBlockedSlotRecord` and `deleteBlockedSlotRecord` to accept `{ courtId, date: Date, time: Date }` (typed `Date`). The DTO is now pure query — no string handling, no parsing.
- [x] 3. **Updated** `lib/services/availability-service.ts`: added `parseLocalDate, parseTimeOfDay` to the import from `@/data/dto-helpers`; in `createBlockedSlot` and `deleteBlockedSlot`, convert the input `dateStr`/`timeStr` to typed `Date` via the parsers before calling the DTO mutations.
- [x] 4. **Verify** — `npx tsc --noEmit` returns 0 new errors in the changed files (same 11 pre-existing in `lib/mock-data.ts` + `.next/dev/types/validator.ts` + `app/(protected)/customer/bookings/page.tsx`). `npm run lint` returns 37 problems (same as before — 0 new). MCP error gate: `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1. Final grep: `parseLocalDate` and `parseTimeOfDay` are defined in `data/dto-helpers.ts` and imported only by `lib/services/availability-service.ts`. The DTO no longer references them.

## Risks

- **Tiny change** — 3 files, ~10 lines moved. tsc catches every type mismatch.
- **No caller of the DTO mutations** exists outside the service (`createBlockedSlot` and `deleteBlockedSlot` in `lib/services/availability-service.ts` are the only callers). The signature change is contained.
- **Pre-existing errors** — 11 tsc errors and 37 lint problems in unrelated files are out of scope; the plan does not introduce new ones.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors in the changed files. The 11 pre-existing errors in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, and `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 37 pre-existing problems in unrelated files are out of scope.
3. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1 row.
4. **Final grep** — `git grep "parseLocalDate\|parseTimeOfDay"` shows them imported only from `@/data/dto-helpers` (the DTO does not import them anymore; the service does).

## Deviations

- **Post-tool typecheck hook fired with a stale read** on the first Edit to the service file (claimed `dateStr` did not exist in the DTO signature — but the DTO had already been updated to accept `date: Date` by then). A second `tsc --noEmit` run after the service edit confirmed the file is clean. No code change needed; just a stale hook read.
- **No callers of the DTO mutations changed** — the only caller of `createBlockedSlotRecord` and `deleteBlockedSlotRecord` is the service. The signature change (string → typed `Date`) is internal to the service ↔ DTO boundary.
