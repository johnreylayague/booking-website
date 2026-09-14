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
