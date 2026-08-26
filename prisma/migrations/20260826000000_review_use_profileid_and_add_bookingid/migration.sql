-- Migration: review_use_profileid_and_add_bookingid
-- Replace userId (User FK) with profileId (Profile FK) and add bookingId (Booking FK)
-- Review → Booking is one-to-one via bookingId (unique constraint)
-- Applied to dev DB via `prisma db push`; recorded here to establish migration history.

BEGIN;

-- Drop the old userId column (profileId and bookingId already added by db push)
ALTER TABLE `review` DROP COLUMN `userId`;

COMMIT;
