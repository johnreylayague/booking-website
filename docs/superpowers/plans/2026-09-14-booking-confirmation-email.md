# Booking Confirmation Email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After a customer completes a booking on `courts/[id]`, send a confirmation email to their Gmail address via the existing Gmail SMTP mailer.

**Architecture:** A new server-only `booking-email-service` calls `sendMail` from `lib/mailer.ts` with HTML from a new `lib/templates/booking-confirmation-email.ts`. `createBookingForUser` in `services/booking-service.ts` invokes the email service right after the SUCCESS branch. Email failures are logged, never thrown — the booking row is already persisted, so the UI must never block on mail. Email is sourced from the better-auth `User.email` linked via `Profile.userId` (User → Profile). Manual verification: book a court in dev and confirm the email lands in Gmail.

**Tech Stack:** Next.js 16, Nodemailer (Gmail SMTP, already wired in `lib/mailer.ts`), Prisma 7 (MySQL), better-auth user schema, TypeScript.

**Spec:** `docs/superpowers/specs/2026-09-14-booking-confirmation-email-design.md` (lives in chat — propose to user that we skip the doc; design above is the spec). No formal spec doc exists for this feature; this plan IS the spec.

## Global Constraints

- **Server-only at every layer:** template + email service MUST be server-only or live behind `'use server'` boundaries. Template uses the existing inline `escapeHtml` helper pattern from `lib/templates/reset-password-email.ts`.
- **Env reuse:** `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` already exist in `lib/mailer.ts` (added by the password-reset task). No new env vars.
- **Email never blocks booking:** Email failures must `console.error` and return, never throw, never roll back the DB. The booking is confirmed; user already saw the success modal.
- **Email source:** Use `User.email` (better-auth's `user` table), looked up from the booking's `profileId` via Prisma join. Do NOT use `Profile.email` — the user picked better-auth user.email.
- **Time formatting:** `date` is a Date at UTC midnight; format with `format(date, 'MMM d, yyyy')` from `date-fns`. `startTime` / `endTime` are stored at UTC midnight + PHT hour; format with `getUTCHours()`-then-pad to `HH:00` (matches existing `getAvailableSlotsForDate` precedent in `services/booking-service.ts:302`).
- **Currency:** `formatPeso` from `@/utils/date-format` (already used by `booking-confirmation.tsx`).
- **No new tests:** Verification is manual in dev (book → check Gmail), per user choice.
- **Naming / file layout:** mailer template in `lib/templates/`, email service in `services/booking-email-service.ts` (mirrors `services/booking-service.ts` style), quick-ref note in `docs/notes/`.

---

## File Structure

| File                                                | Purpose                                                                                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/templates/booking-confirmation-email.ts` (new) | `renderBookingConfirmationEmail(props)` → HTML string, with `escapeHtml` helper.                                                                  |
| `services/booking-email-service.ts` (new)           | `sendBookingConfirmationEmail(profileId)` looks up User.email + booking, renders template, calls `sendMail`, swallows errors via `console.error`. |
| `services/booking-service.ts` (modify)              | `createBookingForUser`: after `SUCCESS`, call `sendBookingConfirmationEmail(profileId)`.                                                          |
| `docs/notes/booking-confirmation-email.md` (new)    | 4-line quick-ref matching the `password-reset.md` pattern.                                                                                        |

No new dependencies. No UI changes — the static text "A confirmation receipt has been sent to your email" in `app/(public)/courts/[id]/_components/booking-confirmation.tsx:101` becomes accurate.

---

## Task 1: Booking confirmation email template

**Files:**

- Create: `lib/templates/booking-confirmation-email.ts`

**Interfaces:**

- Consumes: none (pure function)
- Produces: `renderBookingConfirmationEmail(props: BookingConfirmationEmailProps): string` — the full HTML body used by `sendMail`.

- [ ] **Step 1: Write `lib/templates/booking-confirmation-email.ts`**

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

- [ ] **Step 2: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/templates/booking-confirmation-email.ts
git commit -m "feat(email): add booking confirmation email template"
```

---

## Task 2: Booking email service

**Files:**

- Create: `services/booking-email-service.ts`

**Interfaces:**

- Consumes: `profileId: number` (the Profile row id of the customer who just booked), Prisma client, `sendMail` from `@/lib/mailer`, `renderBookingConfirmationEmail`.
- Produces: `sendBookingConfirmationEmail(profileId: number): Promise<void>` — never throws; logs and returns on any failure.

This service owns everything email-related for the booking-completed event: look up the recipient (`User.email` via Profile.userId), assemble the props (using `Booking` row + `Court` + `Venue`), render the template, ship via `sendMail`. It is called from Task 3 with only `profileId` to keep the call site trivial and the email logic centralized here.

- [ ] **Step 1: Write `services/booking-email-service.ts`**

```ts
import 'server-only';

import { format } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { sendMail } from '@/lib/mailer';
import { renderBookingConfirmationEmail } from '@/lib/templates/booking-confirmation-email';

/**
 * Send the booking-confirmation email to the customer who just booked.
 *
 * Failure policy: NEVER throw. The booking row is already persisted; if Gmail
 * is unreachable or the user's email is missing, we log and return so the
 * caller (the booking service) can still return SUCCESS to the UI.
 *
 * Email source: User.email (better-auth user table) joined via Profile.userId.
 *
 * Inputs to the email body:
 *   - referenceNumber / date / startTime / endTime / total  ← Booking row
 *   - fullName / email                                       ← User row
 *   - courtName                                              ← Court row
 *   - venueName                                              ← Venue row
 *
 * `startTime`/`endTime` are @db.Time(0) stored at UTC midnight + PHT hour.
 * Format them with `getUTCHours()` to match the convention used in
 * `services/booking-service.ts` (e.g. `getAvailableSlotsForDate`).
 */
export async function sendBookingConfirmationEmail(
  profileId: number
): Promise<void> {
  try {
    const booking = await prisma.booking.findFirst({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
      select: {
        referenceNumber: true,
        date: true,
        startTime: true,
        endTime: true,
        total: true,
        court: {
          select: {
            name: true,
            venue: { select: { name: true } },
          },
        },
        profile: {
          select: {
            user: { select: { email: true, name: true } },
          },
        },
      },
    });

    if (!booking) {
      console.error(
        '[booking-email] no booking found for profileId',
        profileId
      );
      return;
    }

    const userEmail = booking.profile.user?.email;
    if (!userEmail) {
      console.error(
        '[booking-email] no User.email for profileId',
        profileId,
        '— skipping confirmation email'
      );
      return;
    }

    const startH = booking.startTime.getUTCHours();
    const endH =
      booking.endTime.getUTCHours() === 0 ? 24 : booking.endTime.getUTCHours();
    const startTime = `${String(startH).padStart(2, '0')}:00`;
    const endTime = `${String(endH).padStart(2, '0')}:00`;
    const durationHours = endH - startH;

    await sendMail({
      to: userEmail,
      subject: `Booking confirmed — ${booking.referenceNumber}`,
      html: renderBookingConfirmationEmail({
        referenceNumber: booking.referenceNumber,
        fullName: booking.profile.user?.name ?? 'Customer',
        courtName: booking.court.name,
        venueName: booking.court.venue.name,
        dateLabel: format(booking.date, 'MMM d, yyyy'),
        startTime,
        endTime,
        durationHours,
        totalLabel: `₱${Number(booking.total).toLocaleString('en-PH')}`,
      }),
    });
  } catch (error) {
    console.error('[booking-email] failed to send confirmation:', error);
  }
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors. If `User.name` is not selectable via the Prisma types (the `User.name` field exists in `prisma/schema.prisma:149`), this should compile fine. If `Booking.court.venue.name` errors due to a missing relation in the generated client, run `npm run prisma:generate` first.

- [ ] **Step 3: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add services/booking-email-service.ts
git commit -m "feat(email): add booking confirmation email service"
```

---

## Task 3: Wire email send into booking creation

**Files:**

- Modify: `services/booking-service.ts` (one import + one call inside `createBookingForUser`)

**Interfaces:**

- Consumes: `sendBookingConfirmationEmail` from `@/services/booking-email-service` (added in Task 2).
- Produces: same `CreateBookingResult` (no signature change). After persisting the booking, fire the email service; the email service never throws.

- [ ] **Step 1: Add the import to `services/booking-service.ts`**

Open `D:\Github\worktrees\booking-website-booking-confirmation-email-service\services\booking-service.ts` and add this import alongside the existing block (near the top, grouped with other `services/` imports):

```ts
import { sendBookingConfirmationEmail } from '@/services/booking-email-service';
```

- [ ] **Step 2: Call the email service after the SUCCESS branch**

In `services/booking-service.ts`, inside `createBookingForUser`, immediately after the existing `const booking = await createBooking({...})` call (around line 757) and before the `return { ... }` SUCCESS block, add:

```ts
// Fire-and-forget confirmation email. The service swallows its own
// failures (logs + returns void), so a Gmail outage cannot fail the
// booking from the UI's perspective.
await sendBookingConfirmationEmail(profileId);
```

The full surrounding tail (current → new):

```ts
const booking = await createBooking({
  profileId,
  idempotencyKey: data.idempotencyKey,
  courtId: data.courtId,
  date,
  startTime: newStart,
  endTime: newEnd,
  subtotal: data.subtotal,
  convenienceFee: data.convenienceFee,
  total: data.total,
  paymentMethod: data.paymentMethod,
});

// Fire-and-forget confirmation email. The service swallows its own
// failures (logs + returns void), so a Gmail outage cannot fail the
// booking from the UI's perspective.
await sendBookingConfirmationEmail(profileId);

return {
  type: ActionResult.SUCCESS,
  data: { referenceNumber: booking.referenceNumber },
  message: 'Booking created.',
};
```

We `await` (not fire-and-forget `void`) to keep server-action ergonomics — a Gmail hiccup won't fail the booking because the email service catches its own errors. If we dropped the `await` to a void chain, errors would still surface as unhandled rejections. Keeping the `await` puts the entire thing on a single error boundary inside `booking-email-service`.

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Lint**

```bash
npm run lint
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "feat(booking): send confirmation email after booking created"
```

---

## Task 4: Quick-ref note

**Files:**

- Create: `docs/notes/booking-confirmation-email.md`

**Interfaces:**

- Consumes: nothing
- Produces: a 4-line `docs/notes/<feature>.md` matching the pattern in `docs/notes/password-reset.md`.

- [ ] **Step 1: Write `docs/notes/booking-confirmation-email.md`**

```md
# Booking confirmation email

# 1. Send

After `createBooking()` writes the row in `services/booking-service.ts:createBookingForUser`, the booking service awaits `sendBookingConfirmationEmail(profileId)` (defined in `services/booking-email-service.ts`). The email service looks up `User.email` via Prisma join (Booking → Profile → User), renders the HTML body from `lib/templates/booking-confirmation-email.ts`, and ships it through `sendMail` (Gmail SMTP via `lib/mailer.ts`).

# 2. Failure mode

The email service catches every error and `console.error`s it, never throwing. A Gmail outage cannot fail the booking from the UI's perspective — the row is already persisted and the success modal has already rendered.

# 3. Source field

Always `User.email` (better-auth user table), joined via `Profile.userId`. Do NOT source from `Profile.email` — they can diverge.
```

- [ ] **Step 2: Commit**

```bash
git add docs/notes/booking-confirmation-email.md
git commit -m "docs(notes): add booking confirmation email quick-ref"
```

---

## Task 5: Manual end-to-end verification

**Files:**

- Modify: `.env` (operator fills in real Gmail values if not already set)

- [ ] **Step 1: Confirm Gmail env vars are set in `.env`**

Open `D:\Github\worktrees\booking-website-booking-confirmation-email-service\.env` (not committed, gitignored) and confirm these are present (carried over from the password-reset task):

- `MAIL_HOST=smtp.gmail.com`
- `MAIL_PORT=465`
- `MAIL_SECURE=true`
- `MAIL_USER=<gmail address sending the mail>`
- `MAIL_PASSWORD=<16-char Gmail App Password>`
- `MAIL_FROM="<App Name> <noreply@yourapp.com>"`

If any are missing, add them. **Do not commit `.env`.**

- [ ] **Step 2: Run the dev server**

```bash
npm run dev
```

Wait for `Ready in …`.

- [ ] **Step 3: Book a court and check Gmail**

1. Open `http://localhost:3000/courts/<some-id>` in a browser logged in as a test customer whose `User.email` you can read.
2. Pick a future date, a time slot, a payment method, click "Pay".
3. On the success modal confirm the reference number.
4. Open the inbox for that customer's Gmail address. Find an email with subject `Booking confirmed — <ref>`.
5. Confirm: reference number, court name, venue name, date, time range, total — all match the booking panel.
6. Confirm the email is from `MAIL_FROM`.

- [ ] **Step 4: Failure-mode spot check (optional but recommended)**

Stop the dev server. Break the Gmail credentials (e.g., set `MAIL_PASSWORD=wrong`). Restart `npm run dev`. Repeat Step 3. The booking should still complete (success modal shows) and the server log should contain:

```
[booking-email] failed to send confirmation: ...
```

NOT a stack trace crashing the response. Restore the real Gmail password when done.

---

## Self-Review

1. **Spec coverage:** Template renderer ✓ (Task 1). Email service with User.email source ✓ (Task 2). Wired into `createBookingForUser` after SUCCESS ✓ (Task 3). Doc note ✓ (Task 4). Manual verification ✓ (Task 5). All design commitments covered.
2. **Placeholder scan:** No "TBD". Every code block is concrete.
3. **Type consistency:** `BookingConfirmationEmailProps`, `sendBookingConfirmationEmail`, `profileId: number` used identically across Tasks 1, 2, 3.
4. **Failure mode:** Task 2's try/catch swallows all errors and logs; Task 3's `await` is on a never-throwing function so the booking service's outer try/catch still holds.
5. **Email source:** User.email via Profile.userId (per user choice). Documented in Task 4 note.
6. **No UI changes:** The static "confirmation receipt has been sent to your email" line in `booking-confirmation.tsx:101` becomes truthful without modification.
