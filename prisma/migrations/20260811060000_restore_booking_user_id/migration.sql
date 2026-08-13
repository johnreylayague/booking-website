-- Restore booking.userId
-- The 20260810111240_init migration dropped booking.userId as part of a
-- cashier-flow redesign that introduced booking.profileId. The current
-- application code in services/booking-service.ts and data/booking-dto.ts
-- still references userId for the customer self-booking flow, so we
-- re-add the column to align the live schema with the Prisma model.

-- AddColumn
ALTER TABLE `booking` ADD COLUMN `userId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `booking_userId_fkey` ON `booking`(`userId`);

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
