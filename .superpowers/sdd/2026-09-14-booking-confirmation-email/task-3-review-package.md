# Task 3 Review Package

**Commit range:** `e424cce..64e1f7c` (single commit, only `services/booking-service.ts` touched)
**Brief:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-3-brief.md`
**Implementer report:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-3-report.md`

## Diff (services/booking-service.ts)

```diff
@@ -42,20 +42,21 @@
 import { getAvailableHoursForPhtDay } from '@/data/availability-dto';
 import { requirePermission } from '@/services/permission-service';
+import { sendBookingConfirmationEmail } from '@/services/booking-email-service';
 import type {
   AdminBookingDetailDTO,
   CashierBookingRowDTO,
   CashierRowStatus,
   DashboardDataDTO,
 } from '@/types/booking';
 import { PERMISSIONS } from '@/constants/permissions';

@@ -760,20 +761,25 @@
       courtId: data.courtId,
       date,
       startTime: newStart,
       endTime: newEnd,
       subtotal: data.subtotal,
       convenienceFee: data.convenienceFee,
       total: data.total,
       paymentMethod: data.paymentMethod,
     });

+    // Fire-and-forget confirmation email. The service swallows its own
+    // failures (logs + returns void), so a Gmail outage cannot fail the
+    // booking from the UI's perspective.
+    await sendBookingConfirmationEmail(profileId);
+
     return {
       type: ActionResult.SUCCESS,
       data: { referenceNumber: booking.referenceNumber },
       message: 'Booking created.',
     };
```

That is the entire diff: 1 added import line + 4 added lines at the insertion point. 0 deletions, 0 changes to surrounding code.

## Global Constraints (binding for this task)

- One new import line, grouped with the existing `services/` imports (the implementation placed it after `@/services/permission-service`).
- One awaited call between `createBooking({...});` close and `return { type: ActionResult.SUCCESS, ... };`.
- MUST be `await`-ed (not fire-and-forget `void`) so any future regression in `sendBookingConfirmationEmail`'s never-throw contract surfaces inside the email service's own try/catch before the booking service's outer try/catch.
- Call argument: `profileId` (already in scope from the function's earlier work).
- No other section of the file touched.
- No other file touched.

## Notes

- `npx tsc --noEmit` clean.
- `npx eslint services/booking-service.ts` reports **zero errors, 1 pre-existing warning** about an unused `logBlock` import — that warning predates this task. Out of scope.

Read the actual file region if you need to confirm placement.
