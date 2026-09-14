import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

// ---------------------------------------------------------------------------
// Mocks for `@/lib/mailer` and `@/lib/prisma`. These MUST be registered before
// the module under test is imported, so we declare them at top level and use a
// dynamic import below.
// ---------------------------------------------------------------------------

interface CapturedMail {
  to: string;
  subject: string;
  html: string;
}

interface BookingFixture {
  referenceNumber: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  total: number;
  court: { name: string; venue: { name: string } };
  profile: { user: { email: string | null; name: string | null } };
}

const sentMails: CapturedMail[] = [];
let nextBooking: BookingFixture | null = null;
let nextDbError: Error | null = null;
let nextSendMailError: Error | null = null;

function reset() {
  sentMails.length = 0;
  nextBooking = null;
  nextDbError = null;
  nextSendMailError = null;
}

// `server-only` throws at import time outside a server context. Mock it as a
// no-op so the module-under-test loads cleanly under `tsx --test`.
mock.module('server-only', { namedExports: {} });

mock.module('@/lib/mailer', {
  namedExports: {
    sendMail: async (payload: CapturedMail) => {
      if (nextSendMailError) throw nextSendMailError;
      sentMails.push(payload);
    },
  },
});

mock.module('@/lib/prisma', {
  namedExports: {
    prisma: {
      booking: {
        findFirst: async () => {
          if (nextDbError) throw nextDbError;
          return nextBooking;
        },
      },
    },
  },
});

// Dynamic import so the mocks above are wired up first.
const { sendBookingConfirmationEmail } =
  await import('./booking-email-service.js');

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------
//
// The booking service stores `startTime`/`endTime` as `@db.Time(0)` values at
// `UTC midnight + PHT hour` (per `services/booking-email-service.ts` doc). The
// email service reads them back with `getUTCHours()`, so the hour portion of
// the UTC instant equals the PHT hour shown in the rendered email. In other
// words: 14:00 PHT  ↔  `new Date('2026-09-14T14:00:00Z')`.
//
// The calendar `date` is a separate field, formatted with date-fns on the
// host's local timezone. In a PHT host it yields the same calendar day.

function makeBaseBooking(): BookingFixture {
  return {
    referenceNumber: 'BK-001',
    date: new Date('2026-09-14T00:00:00Z'),
    // 14:00–16:00 PHT.
    startTime: new Date('2026-09-14T14:00:00Z'),
    endTime: new Date('2026-09-14T16:00:00Z'),
    total: 1500,
    court: { name: 'Court A', venue: { name: 'Main Venue' } },
    profile: { user: { email: 'jane@example.com', name: 'Jane Doe' } },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test('happy path: dispatches mail to User.email with formatted body', async () => {
  reset();
  nextBooking = makeBaseBooking();

  await sendBookingConfirmationEmail(42);

  assert.equal(sentMails.length, 1, 'sendMail called exactly once');
  const m = sentMails[0];
  assert.equal(m.to, 'jane@example.com');
  assert.equal(m.subject, 'Booking confirmed — BK-001');
  // Body content checks — order matters so we can spot regressions.
  assert.match(m.html, /Hi Jane Doe/);
  assert.match(m.html, /BK-001/);
  assert.match(m.html, /Court A/);
  assert.match(m.html, /Main Venue/);
  assert.match(m.html, /Sep 14, 2026/);
  assert.match(m.html, /14:00 - 16:00 \(2 hours\)/);
  assert.match(m.html, /₱1,500/);
});

test('endTime at UTC midnight wraps to 24:00 (cross-day booking)', async () => {
  reset();
  nextBooking = {
    ...makeBaseBooking(),
    // 22:00 PHT → 24:00 PHT (next-day 00:00 UTC).
    startTime: new Date('2026-09-14T22:00:00Z'),
    endTime: new Date('2026-09-15T00:00:00Z'),
  };

  await sendBookingConfirmationEmail(1);

  assert.equal(sentMails.length, 1);
  assert.match(sentMails[0].html, /22:00 - 24:00 \(2 hours\)/);
});

test('one-hour booking pluralizes as "1 hour" (no trailing s)', async () => {
  reset();
  nextBooking = {
    ...makeBaseBooking(),
    startTime: new Date('2026-09-14T14:00:00Z'),
    endTime: new Date('2026-09-14T15:00:00Z'),
  };

  await sendBookingConfirmationEmail(1);

  assert.match(sentMails[0].html, /14:00 - 15:00 \(1 hour\)/);
});

test('total formats with en-PH thousands separator', async () => {
  reset();
  nextBooking = { ...makeBaseBooking(), total: 12345 };

  await sendBookingConfirmationEmail(1);

  assert.match(sentMails[0].html, /₱12,345/);
});

test('no booking for profileId: logs and skips send', async () => {
  reset();
  nextBooking = null;

  await sendBookingConfirmationEmail(99);

  assert.equal(sentMails.length, 0, 'sendMail must not be called');
});

test('missing User.email: logs and skips send', async () => {
  reset();
  nextBooking = {
    ...makeBaseBooking(),
    profile: { user: { email: null, name: 'Jane' } },
  };

  await sendBookingConfirmationEmail(1);

  assert.equal(
    sentMails.length,
    0,
    'sendMail must not be called when email is missing'
  );
});

test('DB throws: error is swallowed, no send, no propagation', async () => {
  reset();
  nextDbError = new Error('db connection refused');

  // The contract is "never throw" — the booking row is already persisted and
  // the caller must still receive a normal return.
  await sendBookingConfirmationEmail(1);

  assert.equal(
    sentMails.length,
    0,
    'sendMail must not be called when DB fails'
  );
});

test('sendMail throws: error is swallowed, never propagates', async () => {
  reset();
  nextBooking = makeBaseBooking();
  nextSendMailError = new Error('gmail unreachable');

  await assert.doesNotReject(
    async () => sendBookingConfirmationEmail(1),
    'sendBookingConfirmationEmail must never throw even when sendMail fails'
  );
});
