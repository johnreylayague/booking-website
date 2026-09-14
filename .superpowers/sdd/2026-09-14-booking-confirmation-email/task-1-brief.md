# Task 1: Booking confirmation email template

> Task brief — referenced by the implementer subagent. Read this file as your requirements source.

**Files:**

- Create: `lib/templates/booking-confirmation-email.ts`

**Interfaces:**

- Consumes: none (pure function)
- Produces: `renderBookingConfirmationEmail(props: BookingConfirmationEmailProps): string` — the full HTML body. `BookingConfirmationEmailProps` defined inline below.

**Reference patterns to follow verbatim:**

- Style + `escapeHtml` helper from `lib/templates/reset-password-email.ts` (already in this repo).
- Inline CSS, single apostrophe-quoted string template, `system-ui, sans-serif` font family, `max-width: 560px`.

## Steps

### Step 1: Write `lib/templates/booking-confirmation-email.ts`

```ts
export interface BookingConfirmationEmailProps {
  referenceNumber: string;
  fullName: string;
  courtName: string;
  venueName: string;
  dateLabel: string; // already-formatted, e.g. "Sep 14, 2026"
  startTime: string; // already-formatted, e.g. "14:00"
  endTime: string; // already-formatted, e.g. "16:00"
  durationHours: number; // 1, 2, 3, ...
  totalLabel: string; // already-formatted, e.g. "₱1,000"
}

export function renderBookingConfirmationEmail({
  referenceNumber,
  fullName,
  courtName,
  venueName,
  dateLabel,
  startTime,
  endTime,
  durationHours,
  totalLabel,
}: BookingConfirmationEmailProps): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 20px;">Booking confirmed</h1>
      <p>Hi ${escapeHtml(fullName)},</p>
      <p>Your booking is confirmed. Here are the details:</p>

      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 0; color: #666; font-size: 14px;">Reference</td>
          <td style="padding: 8px 0; font-family: monospace; font-weight: 600; text-align: right;">${escapeHtml(referenceNumber)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666; font-size: 14px;">Court</td>
          <td style="padding: 8px 0; font-weight: 600; text-align: right;">${escapeHtml(courtName)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666; font-size: 14px;">Venue</td>
          <td style="padding: 8px 0; text-align: right;">${escapeHtml(venueName)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666; font-size: 14px;">Date</td>
          <td style="padding: 8px 0; text-align: right;">${escapeHtml(dateLabel)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666; font-size: 14px;">Time</td>
          <td style="padding: 8px 0; text-align: right;">${escapeHtml(startTime)} - ${escapeHtml(endTime)} (${durationHours} hour${durationHours === 1 ? '' : 's'})</td>
        </tr>
        <tr>
          <td style="padding: 16px 0 0; color: #111; font-size: 16px; font-weight: 600; border-top: 1px solid #eee;">Total paid</td>
          <td style="padding: 16px 0 0; color: #111; font-size: 16px; font-weight: 600; text-align: right; border-top: 1px solid #eee;">${escapeHtml(totalLabel)}</td>
        </tr>
      </table>

      <p style="color: #666; font-size: 13px;">Please arrive 10 minutes before your time slot. To cancel, go to "My Bookings" in the customer portal.</p>
      <p style="color: #666; font-size: 13px;">Reference number: ${escapeHtml(referenceNumber)}</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
```

### Step 2: Lint

```bash
npm run lint
```

Expected: no errors.

### Step 3: Commit

```bash
git add lib/templates/booking-confirmation-email.ts
git commit -m "feat(email): add booking confirmation email template"
```
