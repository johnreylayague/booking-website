-- Change Booking.profileId from VARCHAR (Profile.uuid) to INT (Profile.id)
-- This aligns with the design intent of using the Profile primary key as the
-- Booking FK. The previous 20260810111240_init migration added profileId as
-- VARCHAR(191) referencing profile.uuid; the merged schema now uses Int.

-- Step 1: Drop the existing FK constraint and index (column type is changing)
ALTER TABLE `booking` DROP FOREIGN KEY `booking_profileId_fkey`;
DROP INDEX `booking_profileId_idx` ON `booking`;

-- Step 2: Backfill — copy the profile integer id into a temp column using
-- the existing uuid value. Safe because every booking.profileId currently
-- references an existing profile (NOT NULL FK was enforced at insert time).
ALTER TABLE `booking` ADD COLUMN `profileIdNew` INTEGER NULL;
UPDATE `booking` b
  JOIN `profile` p ON p.`uuid` = b.`profileId`
  SET b.`profileIdNew` = p.`id`;
ALTER TABLE `booking` DROP COLUMN `profileId`;
ALTER TABLE `booking` CHANGE COLUMN `profileIdNew` `profileId` INTEGER NOT NULL;

-- Step 3: Recreate index and FK pointing at profile.id
CREATE INDEX `booking_profileId_idx` ON `booking`(`profileId`);
ALTER TABLE `booking` ADD CONSTRAINT `booking_profileId_fkey`
  FOREIGN KEY (`profileId`) REFERENCES `profile`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
