# Fix Inline Type Import in booking-service.ts

## Objective

Per the user's clarification: `lib/services/booking-service.ts:89` has an inline `import('@/lib/dto/booking').AdminBookingDetailDTO[]` inside a return-type annotation. This violates `docs/notes/code-format.md` Rule 4 ("Type Imports — Place at the Top, Not Inline"). The fix is a one-liner: add the type to the top-level `import type` and remove the inline import.

## Current Behavior

`lib/services/booking-service.ts:89` has the inline import inside a return type:

```ts
export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: import('@/lib/dto/booking').AdminBookingDetailDTO[]; total: number; totalPages: number }> {
```

The top-level import block (lines 24-32) currently imports only `DashboardDataDTO` from `@/lib/dto/booking`:

```ts
import type { DashboardDataDTO } from '@/lib/dto/booking';
import type { BookingConfirmationDTO, BookingDTO } from '@/data/booking-dto';
```

`AdminBookingDetailDTO` was previously in the top-level imports but was removed when I rewrote the file (the inline import snuck in as a shortcut). Per Rule 4, all type imports belong at the top.

**Other service files checked:** `lib/services/page-service.ts` and `lib/services/availability-service.ts` — no inline type imports. Only `booking-service.ts` needs the fix.

## Approach

One change in one file. Add `AdminBookingDetailDTO` to the existing top-level type import and remove the inline `import('@/lib/dto/booking')` prefix from the return type.

## Affected Files

| File | Change |
|---|---|
| `lib/services/booking-service.ts` | Add `AdminBookingDetailDTO` to the top-level type import from `@/lib/dto/booking`. Remove the inline `import('@/lib/dto/booking').` prefix from `getAdminBookingsPage`'s return type. |

## Code Changes

### Before / after — `lib/services/booking-service.ts:29` (top-level import)

```ts
// before
import type { DashboardDataDTO } from '@/lib/dto/booking';
```

```ts
// after
import type { AdminBookingDetailDTO, DashboardDataDTO } from '@/lib/dto/booking';
```

### Before / after — `lib/services/booking-service.ts:89` (return-type annotation)

```ts
// before — inline import inside the return type
export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: import('@/lib/dto/booking').AdminBookingDetailDTO[]; total: number; totalPages: number }> {
```

```ts
// after — type imported at the top; use the named type
export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
```

## Steps

- [ ] 1. Edit `lib/services/booking-service.ts:29` — add `AdminBookingDetailDTO` to the top-level type import.
- [ ] 2. Edit `lib/services/booking-service.ts:89` — remove the inline `import('@/lib/dto/booking').` prefix; use the named type.
- [ ] 3. Verify: `npx tsc --noEmit` (expect 0 new errors), `npm run lint` (expect 0 new warnings), MCP error gate (`get_errors` + `test_connection` + `SELECT 1`). Final grep: no `import('...')` patterns in the service files.

## Risks

- **Tiny change** in one file. tsc catches any mismatch. The two changes are paired — adding the import without removing the inline would be a no-op; removing the inline without adding the import would be a type error. Both must be done together.
- No behavior change. No other files affected. No callers affected.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 11 pre-existing errors in unrelated files are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 37 pre-existing problems in unrelated files are out of scope.
3. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1.
4. **Final grep** — `grep -nE "import\(['\"]@/" lib/services/ data/` returns no matches.

## Deviations

(empty until implementation begins)
