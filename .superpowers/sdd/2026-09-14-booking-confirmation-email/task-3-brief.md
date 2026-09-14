# Task 3: Wire email send into booking creation

> Task brief — read as your requirements source. This is a wiring task.

**Files:**

- Modify: `services/booking-service.ts` (one import + one call inside `createBookingForUser`)
- The exact insertion point is line 768–770: between `createBooking({...})` and the `return { type: ActionResult.SUCCESS, ... }`.

**Interfaces:**

- Consumes: `sendBookingConfirmationEmail` from `@/services/booking-email-service` (created in Task 2).
- Produces: same `CreateBookingResult` (no signature change). After persisting the booking, fire the email service; the email service catches its own errors, so this never throws.

**Context from earlier tasks:**

- Task 2 created `sendBookingConfirmationEmail(profileId: number): Promise<void>` — never throws.
- The booking is created in `services/booking-service.ts` and the SUCCESS branch returns shortly after. We `await` the email (not fire-and-forget `void`) so any unhandled rejection would surface inside the email service's own try/catch — and the booking service's outer try/catch remains the safety net.

## Steps

### Step 1: Read the current code

Open `D:\Github\worktrees\booking-website-booking-confirmation-email-service\services\booking-service.ts` and locate the import block at the top (~line 1–80) and the tail of `createBookingForUser` (~line 757–775, after the `// ── Overlap detection` divider). Do not modify any other lines.

### Step 2: Add the import

Group with the existing block of `services/` and `data/` imports near the top of the file. A safe spot is right after the existing `@/services/permission-service` import (around line 51) or right after the existing `@/constants/permissions` import (around line 58). Add:

```ts
import { sendBookingConfirmationEmail } from '@/services/booking-email-service';
```

Do not touch any other imports.

### Step 3: Insert the call in the SUCCESS path

Find this exact block in `createBookingForUser`:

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

return {
  type: ActionResult.SUCCESS,
  data: { referenceNumber: booking.referenceNumber },
  message: 'Booking created.',
};
```

Replace it with EXACTLY:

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

The diff is 4 added lines (one comment block + one `await` line) plus a blank line. Nothing else changes — no other branches, no other imports.

### Step 4: Type-check

```bash
npx tsc --noEmit
```

Expected: no errors. If you accidentally typed a wrong import, fix and re-run.

### Step 5: Lint the touched file

```bash
npx eslint services/booking-service.ts
```

Expected: no errors. Do NOT run `npm run lint` (pre-existing debt in unrelated files will exit 1 — controller's prior ruling already authorized per-file lint).

### Step 6: Commit

```bash
git add services/booking-service.ts
git commit -m "feat(booking): send confirmation email after booking created"
```

### Step 7: Write report

Write to `D:\Github\worktrees\booking-website-booking-confirmation-email-service\.superpowers\sdd\2026-09-14-booking-confirmation-email\task-3-report.md`:

- Status: DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED
- Commit SHA
- Verbatim output of `npx tsc --noEmit` and `npx eslint services/booking-service.ts`
- One-paragraph summary
- Concerns (if any)

## Hard rules

- Do NOT dispatch any subagents.
- Do NOT modify any other file or any other section of `booking-service.ts`. The change set is exactly: 1 import line + 4 inserted lines between `createBooking({...})` and the SUCCESS `return`.
- The added call MUST be inside the `createBookingForUser` function's SUCCESS path (after `createBooking` resolves, before the SUCCESS `return`).
- If `npx tsc` errors reference anything other than a typo you made, return BLOCKED with the full output.
- If `npx eslint services/booking-service.ts` produces ANY error, return BLOCKED with the full output.
- Do not refactor surrounding code. Do not rename. Do not reorder existing imports.

Implement now.
