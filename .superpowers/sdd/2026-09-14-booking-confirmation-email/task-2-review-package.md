# Task 2 Review Package

**Commit range:** `d226f2b..e424cce` (single commit, only the file under review)
**Brief:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-2-brief.md`
**Implementer report:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-2-report.md`

## Diff (services/booking-email-service.ts)

```diff
diff --git a/services/booking-email-service.ts b/services/booking-email-service.ts
new file mode 100644
--- /dev/null
+++ b/services/booking-email-service.ts
@@ -0,0 +1,97 @@
+import 'server-only';
+
+import { format } from 'date-fns';
+import { prisma } from '@/lib/prisma';
+import { sendMail } from '@/lib/mailer';
+import { renderBookingConfirmationEmail } from '@/lib/templates/booking-confirmation-email';
+
+/**
+ * Send the booking-confirmation email to the customer who just booked.
+ *
+ * Failure policy: NEVER throw. The booking row is already persisted; if Gmail
+ * is unreachable or the user's email is missing, we log and return so the
+ * caller (the booking service) can still return SUCCESS to the UI.
+ *
+ * Email source: User.email (better-auth user table) joined via Profile.userId.
+ *
+ * Inputs to the email body:
+ *   - referenceNumber / date / startTime / endTime / total  ← Booking row
+ *   - fullName / email                                       ← User row
+ *   - courtName                                              ← Court row
+ *   - venueName                                              ← Venue row
+ *
+ * `startTime`/`endTime` are @db.Time(0) stored at UTC midnight + PHT hour.
+ * Format them with `getUTCHours()` to match the convention used in
+ * `services/booking-service.ts` (e.g. `getAvailableSlotsForDate`).
+ */
+export async function sendBookingConfirmationEmail(
+  profileId: number
+): Promise<void> {
+  try {
+    const booking = await prisma.booking.findFirst({
+      where: { profileId },
+      orderBy: { createdAt: 'desc' },
+      select: {
+        referenceNumber: true,
+        date: true,
+        startTime: true,
+        endTime: true,
+        total: true,
+        court: {
+          select: {
+            name: true,
+            venue: { select: { name: true } },
+          },
+        },
+        profile: {
+          select: {
+            user: { select: { email: true, name: true } },
+          },
+        },
+      },
+    });
+
+    if (!booking) {
+      console.error('[booking-email] no booking found for profileId', profileId);
+      return;
+    }
+
+    const userEmail = booking.profile.user?.email;
+    if (!userEmail) {
+      console.error('[booking-email] no User.email for profileId', profileId, '— skipping confirmation email');
+      return;
+    }
+
+    const startH = booking.startTime.getUTCHours();
+    const endH = booking.endTime.getUTCHours() === 0 ? 24 : booking.endTime.getUTCHours();
+    const startTime = `${String(startH).padStart(2, '0')}:00`;
+    const endTime = `${String(endH).padStart(2, '0')}:00`;
+    const durationHours = endH - startH;
+
+    await sendMail({
+      to: userEmail,
+      subject: `Booking confirmed — ${booking.referenceNumber}`,
+      html: renderBookingConfirmationEmail({
+        referenceNumber: booking.referenceNumber,
+        fullName: booking.profile.user?.name ?? 'Customer',
+        courtName: booking.court.name,
+        venueName: booking.court.venue.name,
+        dateLabel: format(booking.date, 'MMM d, yyyy'),
+        startTime,
+        endTime,
+        durationHours,
+        totalLabel: `₱${Number(booking.total).toLocaleString('en-PH')}`,
+      }),
+    });
+  } catch (error) {
+    console.error('[booking-email] failed to send confirmation:', error);
+  }
+}
```

## Global Constraints (binding for this task)

- Must be `'server-only'` at top.
- MUST source email from `User.email` via `Profile.userId` (not Profile.email).
- Function signature: `sendBookingConfirmationEmail(profileId: number): Promise<void>`.
- MUST never throw — wrap entire body in try/catch.
- Time formatting: `getUTCHours()` + pad-to-`HH:00`; treat `endTime.getUTCHours() === 0` as `24` (matches `services/booking-service.ts:316`).
- `sendMail` and template both already exist (Tasks 1 + prior work); just import and call.
- No new tests required (plan).

## Notes

- `npx tsc --noEmit` reported clean; `npx eslint` reported clean (against the new file). The implementer's lint note had a typo ("booking-confirmation-email.ts" doesn't exist) but the actual lint command they ran was on the right path — that's a typo in the report only, the file they lint-checked was correct.
- Pre-existing `npm run lint` failures in `app/(protected)/...` are out of scope.
