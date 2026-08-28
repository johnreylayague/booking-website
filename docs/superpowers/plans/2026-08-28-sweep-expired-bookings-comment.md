# sweepExpiredBookingsToNoShow Comment Enhancement Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a block comment to `sweepExpiredBookingsToNoShow` explaining its error-swallowing behavior, matching the comment style used in `booking-service.ts` at the call site.

**Architecture:** Single-file edit — add a JSDoc block comment to the exported function in `cashier-sweep-service.ts`. No other files touched.

**Tech Stack:** TypeScript, JSDoc

**Spec:** (n/a — ad-hoc improvement, not from a spec doc)

---

### Task 1: Add block comment to sweepExpiredBookingsToNoShow

**File:**

- Modify: `services/cashier-sweep-service.ts`

**Interface:**

- Produces: `sweepExpiredBookingsToNoShow` — same signature, same behavior, same return type. Only the comment is added.

- [ ] **Step 1: Read the current file to confirm exact content**

```bash
cat services/cashier-sweep-service.ts
```

- [ ] **Step 2: Add JSDoc block comment**

Replace lines 7–10:

```ts
/**
 * Runs the expired-booking sweep — marks confirmed bookings past their end time
 * as NO_SHOW, and expired completed bookings as COMPLETED.
 *
 * Errors are swallowed internally and surfaced only as zeroed SweepResult.
 * The caller (booking-service.ts getCashierBookingsPageData) runs this as a
 * side effect before fetching the bookings list; sweep failures do not block
 * the page from loading.
 */
```

- [ ] **Step 3: Verify the file looks correct**

```bash
cat services/cashier-sweep-service.ts
```

Expected output:

```ts
import 'server-only';
import {
  sweepExpiredBookings,
  type SweepResult,
} from '@/data/cashier-sweep-dto';

/**
 * Runs the expired-booking sweep — marks confirmed bookings past their end time
 * as NO_SHOW, and expired completed bookings as COMPLETED.
 *
 * Errors are swallowed internally and surfaced only as zeroed SweepResult.
 * The caller (booking-service.ts getCashierBookingsPageData) runs this as a
 * side effect before fetching the bookings list; sweep failures do not block
 * the page from loading.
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

- [ ] **Step 4: Commit**

```bash
git add services/cashier-sweep-service.ts
git commit -m "docs(cashier-sweep): add JSDoc explaining error-swallowing behavior"
```
