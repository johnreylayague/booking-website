# Booking confirmation email

# 1. Send

After `createBooking()` writes the row in `services/booking-service.ts:createBookingForUser`, the booking service awaits `sendBookingConfirmationEmail(profileId)` (defined in `services/booking-email-service.ts`). The email service looks up `User.email` via Prisma join (Booking → Profile → User), renders the HTML body from `lib/templates/booking-confirmation-email.ts`, and ships it through `sendMail` (Gmail SMTP via `lib/mailer.ts`).

# 2. Failure mode

The email service catches every error and `console.error`s it, never throwing. A Gmail outage cannot fail the booking from the UI's perspective — the row is already persisted and the success modal has already rendered.

# 3. Source field

Always `User.email` (better-auth user table), joined via `Profile.userId`. Do NOT source from `Profile.email` — they can diverge.
