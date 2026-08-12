-- Drop booking.userId
-- The column was added in 20260811060000_restore_booking_user_id to keep
-- the customer self-cancel path simple. We now route ownership through
-- Booking.profile.userId (Profile.userId is unique and nullable; walk-ins
-- have NULL). The cashier Online tab already filters by customerEmail, not
-- booking.userId, so this drop is transparent to the UI.

-- DropForeignKey
ALTER TABLE `booking` DROP FOREIGN KEY `booking_userId_fkey`;

-- DropIndex
DROP INDEX `booking_userId_fkey` ON `booking`;

-- DropColumn
ALTER TABLE `booking` DROP COLUMN `userId`;
