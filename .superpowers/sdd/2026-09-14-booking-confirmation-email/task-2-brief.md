# Task 2: Booking email service

> Task brief — read this as your requirements source. Copy code blocks verbatim.

**Files:**

- Create: `services/booking-email-service.ts`

**Interfaces:**

- Consumes: `prisma` from `@/lib/prisma`, `sendMail` from `@/lib/mailer`, `renderBookingConfirmationEmail` from `@/lib/templates/booking-confirmation-email`.
- Produces: `sendBookingConfirmationEmail(profileId: number): Promise<void>`. Must NEVER throw — all errors are caught and `console.error`'d.

**Reference files (read once before writing):**

- `lib/mailer.ts` — confirms `sendMail({ to, subject, html })` signature.
- `lib/templates/booking-confirmation-email.ts` — interface you must populate: `referenceNumber, fullName, courtName, venueName, dateLabel, startTime, endTime, durationHours, totalLabel`.
- `prisma/schema.prisma` — `User.email` lives on the better-auth User table, joined from Profile via `Profile.userId`. Booking → Profile is via `Booking.profileId`. Court → Venue is `Court.venue` (object).
- `services/booking-service.ts:300-324` — pattern for `getUTCHours()` time formatting.

## Steps

### Step 1: Write `services/booking-email-service.ts`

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

### Step 2: Type-check

```bash
npx tsc --noEmit
```

Expected: no errors. If you hit a Prisma types issue like `Booking.court.venue.name` not resolving, run `npm run prisma:generate` and retry.

### Step 3: Lint

```bash
npx eslint services/booking-email-service.ts
```

Expected: no errors. Do NOT run `npm run lint` — it exits 1 on pre-existing debt in unrelated files. The controller's ruling on the ledger already authorized per-file lint for this scope.

### Step 4: Commit

```bash
git add services/booking-email-service.ts
git commit -m "feat(email): add booking confirmation email service"
```

### Step 5: Write report

Write the report to `D:\Github\worktrees\booking-website-booking-confirmation-email-service\.superpowers\sdd\2026-09-14-booking-confirmation-email\task-2-report.md` containing:

- Status: DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED
- Commit SHA
- Output of `npx tsc --noEmit` and `npx eslint services/booking-email-service.ts` (paste verbatim)
- One-paragraph summary
- Concerns (if any)

## Hard rules

- Do NOT dispatch any subagents.
- Do NOT modify any file outside `services/booking-email-service.ts` (Task 3 is separate).
- Code MUST be copied verbatim from Step 1 — no refactoring, no extra helpers, no logging improvements, no tests added.
- If `npx tsc --noEmit` errors are about Prisma generated types, run `npm run prisma:generate` once and retry; if it still errors, return BLOCKED with the full error output.
- If `npx eslint` errors at all, return BLOCKED with the full output.

Implement now.
