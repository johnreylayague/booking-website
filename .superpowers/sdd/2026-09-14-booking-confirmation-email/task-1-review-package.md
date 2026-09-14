# Task 1 Review Package

**Commit range:** `7baf2d0..d226f2b` (single commit)
**Brief:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-1-brief.md`
**Implementer report:** `.superpowers/sdd/2026-09-14-booking-confirmation-email/task-1-report.md`

## Diff

```diff
diff --git a/lib/templates/booking-confirmation-email.ts b/lib/templates/booking-confirmation-email.ts
new file mode 100644
index 0000000..1efb186
--- /dev/null
+++ b/lib/templates/booking-confirmation-email.ts
@@ -0,0 +1,70 @@
+export interface BookingConfirmationEmailProps {
+  referenceNumber: string;
+  fullName: string;
+  courtName: string;
+  venueName: string;
+  dateLabel: string; // already-formatted, e.g. "Sep 14, 2026"
+  startTime: string; // already-formatted, e.g. "14:00"
+  endTime: string; // already-formatted, e.g. "16:00"
+  durationHours: number; // 1, 2, 3, ...
+  totalLabel: string; // already-formatted, e.g. "₱1,000"
+}
+
+export function renderBookingConfirmationEmail({
+  referenceNumber,
+  fullName,
+  courtName,
+  venueName,
+  dateLabel,
+  startTime,
+  endTime,
+  durationHours,
+  totalLabel,
+}: BookingConfirmationEmailProps): string {
+  return `
+    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
+      <h1 style="color: #111; font-size: 20px;">Booking confirmed</h1>
+      <p>Hi ${escapeHtml(fullName)},</p>
+      <p>Your booking is confirmed. Here are the details:</p>
+
+      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
+        <tr>
+          <td style="padding: 8px 0; color: #666; font-size: 14px;">Reference</td>
+          <td style="padding: 8px 0; font-family: monospace; font-weight: 600; text-align: right;">${escapeHtml(referenceNumber)}</td>
+        </tr>
+        <tr>
+          <td style="padding: 8px 0; color: #666; font-size: 14px;">Court</td>
+          <td style="padding: 8px 0; font-weight: 600; text-align: right;">${escapeHtml(courtName)}</td>
+        </tr>
+        <tr>
+          <td style="padding: 8px 0; color: #666; font-size: 14px;">Venue</td>
+          <td style="padding: 8px 0; text-align: right;">${escapeHtml(venueName)}</td>
+        </tr>
+        <tr>
+          <td style="padding: 8px 0; color: #666; font-size: 14px;">Date</td>
+          <td style="padding: 8px 0; text-align: right;">${escapeHtml(dateLabel)}</td>
+        </tr>
+        <tr>
+          <td style="padding: 8px 0; color: #666; font-size: 14px;">Time</td>
+          <td style="padding: 8px 0; text-align: right;">${escapeHtml(startTime)} - ${escapeHtml(endTime)} (${durationHours} hour${durationHours === 1 ? '' : 's'})</td>
+        </tr>
+        <tr>
+          <td style="padding: 16px 0 0; color: #111; font-size: 16px; font-weight: 600; border-top: 1px solid #eee;">Total paid</td>
+          <td style="padding: 16px 0 0; color: #111; font-size: 16px; font-weight: 600; text-align: right; border-top: 1px solid #eee;">${escapeHtml(totalLabel)}</td>
+        </tr>
+      </table>
+
+      <p style="color: #666; font-size: 13px;">Please arrive 10 minutes before your time slot. To cancel, go to "My Bookings" in the customer portal.</p>
+      <p style="color: #666; font-size: 13px;">Reference number: ${escapeHtml(referenceNumber)}</p>
+    </div>
+  `;
+}
+
+function escapeHtml(s: string): string {
+  return s
+    .replace(/&/g, '&amp;')
+    .replace(/</g, '&lt;')
+    .replace(/>/g, '&gt;')
+    .replace(/"/g, '&quot;')
+    .replace(/'/g, '&#39;');
+}
```

## Global Constraints (binding for this task)

- Template MUST live in `lib/templates/` matching sibling `reset-password-email.ts`.
- Style: inline CSS, `system-ui, sans-serif`, `max-width: 560px`. `escapeHtml` helper present (HTML injection-safe).
- Server-only code can live in `lib/templates/` without `'use server'` import — pure string function is safe.

## Notes for the reviewer

- No tests added (plan explicitly says "No new tests").
- `npm run lint` exits 1 due to 12 PRE-EXISTING errors in unrelated files (admin/_, shared/_). The new file itself is lint-clean.
- All values to use were given verbatim in the brief — spec compliance = transcription fidelity.
