-- DropForeignKey
ALTER TABLE `booking` DROP FOREIGN KEY `booking_userId_fkey`;

-- DropIndex
DROP INDEX `booking_userId_fkey` ON `booking`;

-- AlterTable
ALTER TABLE `booking` ADD COLUMN `cashChange` DECIMAL(12, 2) NULL,
    ADD COLUMN `cashTendered` DECIMAL(12, 2) NULL,
    ADD COLUMN `paymentReference` VARCHAR(64) NULL,
    ADD COLUMN `walkInCustomerId` INTEGER NULL,
    MODIFY `userId` VARCHAR(191) NULL,
    MODIFY `paymentMethod` ENUM('GCASH', 'MAYA', 'CARD', 'CASH') NULL;

-- CreateTable
CREATE TABLE `walk_in_customer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `phoneNumber` VARCHAR(191) NULL,
    `capturedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `walk_in_customer_uuid_key`(`uuid`),
    INDEX `walk_in_customer_fullName_idx`(`fullName`),
    INDEX `walk_in_customer_phoneNumber_idx`(`phoneNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `booking_walkInCustomerId_idx` ON `booking`(`walkInCustomerId`);

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_walkInCustomerId_fkey` FOREIGN KEY (`walkInCustomerId`) REFERENCES `walk_in_customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
