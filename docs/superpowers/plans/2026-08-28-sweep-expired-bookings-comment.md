# sweepExpiredBookingsToNoShow Code Format Compliance Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update `sweepExpiredBookingsToNoShow` to follow the same service-layer patterns as `booking-service.ts`, `permission-service.ts`, and `customer-booking-service.ts`:

- Add `requirePermission` auth check
- Return a discriminated union result type (`SuccessResult | UnauthorizedResult | ForbiddenResult | UnexpectedResult`) instead of the raw data-layer `SweepResult`
- Return `UnexpectedResult` on error instead of swallowing it and returning zeroed `SweepResult`
- Update the call site in `booking-service.ts` to handle the new return type

**Architecture:** Two-file edit:

1. Rewrite `sweepExpiredBookingsToNoShow` in `cashier-sweep-service.ts` with proper auth + result type
2. Update the call site in `booking-service.ts` to handle the new return type (errors are still swallowed at the call site, but the function itself follows the service pattern)

**Tech Stack:** TypeScript, JSDoc

**Spec:** (n/a — ad-hoc improvement)

---

## Global Constraints

- `requirePermission` comes from `@/services/permission-service`
- `ActionResult`, `SuccessResult`, `UnauthorizedResult`, `ForbiddenResult`, `UnexpectedResult` come from `@/utils/action-result`
- `PERMISSIONS` comes from `@/constants/permissions`
- The call site in `booking-service.ts` must still swallow sweep errors (as documented in its comment) — the change is only that `sweepExpiredBookingsToNoShow` itself follows the standard service pattern

---

### Task 1: Rewrite sweepExpiredBookingsToNoShow in cashier-sweep-service.ts

**Files:**

- Modify: `services/cashier-sweep-service.ts`

**Current code (lines 1–25):**

```ts
import 'server-only';
import {
  sweepExpiredBookings,
  type SweepResult,
} from '@/data/cashier-sweep-dto';

/**
 * Service layer: delegates sweep to data layer.
 * Owns error handling and logging; data layer handles DB access.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<SweepResult> {
  try {
    const result = await sweepExpiredBookings();
    const total = result.sweptToCompleted + result.sweptToNoShow;
    if (total > 0) {
      console.info(
        `[cashier.sweep] Marked ${result.sweptToNoShow} as NO_SHOW, ${result.sweptToCompleted} as COMPLETED`
      );
    }
    return result;
  } catch (error) {
    console.error('[cashier.sweep] Sweep failed:', error);
    return { sweptToNoShow: 0, sweptToCompleted: 0 };
  }
}
```

**Interface:**

- Produces: `sweepExpiredBookingsToNoShow` — new return type `Promise<SweepResult>` → `Promise<SweepResultResult>`

```ts
export type SweepResultResult =
  | SuccessResult<SweepResult>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;
```

- [ ] **Step 1: Read the current file to confirm exact content**

```bash
cat services/cashier-sweep-service.ts
```

- [ ] **Step 2: Replace the entire file content**

```ts
import 'server-only';

import {
  sweepExpiredBookings,
  type SweepResult,
} from '@/data/cashier-sweep-dto';
import { requirePermission } from '@/services/permission-service';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';
import { PERMISSIONS } from '@/constants/permissions';

/**
 * Result union for `sweepExpiredBookingsToNoShow` — follows the standard
 * service-layer pattern of (Success | Unauthorized | Forbidden | Unexpected).
 */
export type SweepResultResult =
  | SuccessResult<SweepResult>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Runs the expired-booking sweep — marks confirmed bookings past their end time
 * as NO_SHOW, and expired completed bookings as COMPLETED.
 *
 * Requires `bookings.update` permission. Errors during the sweep are returned
 * as `UnexpectedResult` rather than being swallowed, so callers that care
 * about the result can act on it. The call site in `booking-service.ts`
 * still swallows these errors at the page level — this function itself follows
 * the standard service pattern.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<SweepResultResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    const result = await sweepExpiredBookings();
    const total = result.sweptToCompleted + result.sweptToNoShow;
    if (total > 0) {
      console.info(
        `[cashier.sweep] Marked ${result.sweptToNoShow} as NO_SHOW, ${result.sweptToCompleted} as COMPLETED`
      );
    }
    return {
      type: ActionResult.SUCCESS,
      data: result,
      message: 'Sweep completed.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}
```

- [ ] **Step 3: Verify the file looks correct**

```bash
cat services/cashier-sweep-service.ts
```

- [ ] **Step 4: Commit**

```bash
git add services/cashier-sweep-service.ts
git commit -m "refactor(cashier-sweep): add requirePermission and UnexpectedResult to sweepExpiredBookingsToNoShow"
```

---

### Task 2: Update call site in booking-service.ts to handle new return type

**Files:**

- Modify: `services/booking-service.ts:608-610`

**Current code (lines 608-610):**

```ts
// Run sweep before fetching — its errors are swallowed internally.
await sweepExpiredBookingsToNoShow();
```

**Interface:**

- Consumes: `sweepExpiredBookingsToNoShow` now returns `SweepResultResult`. The call site ignores the result (errors swallowed per the comment), so only the return type annotation matters — no logic change needed.

- [ ] **Step 1: Read the relevant lines to confirm exact content**

```bash
sed -n '605,615p' services/booking-service.ts
```

- [ ] **Step 2: Update the comment on line 609 to reflect the new behavior**

Replace:

```ts
// Run sweep before fetching — its errors are swallowed internally.
await sweepExpiredBookingsToNoShow();
```

With:

```ts
// Run sweep before fetching — its errors are returned as UnexpectedResult
// but swallowed here so the page still loads.
await sweepExpiredBookingsToNoShow();
```

- [ ] **Step 3: Verify the change**

```bash
sed -n '605,615p' services/booking-service.ts
```

Expected output:

```ts
  try {
    // Run sweep before fetching — its errors are returned as UnexpectedResult
    // but swallowed here so the page still loads.
    await sweepExpiredBookingsToNoShow();

    const isUpcoming = params.tab === 'upcoming';
```

- [ ] **Step 4: Commit**

```bash
git add services/booking-service.ts
git commit -m "docs(booking): clarify sweep error handling comment in getCashierBookingsPageData"
```
