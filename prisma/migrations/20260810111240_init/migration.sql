/*
  Warnings:

  - You are about to drop the column `userId` on the `booking` table. All the data in the column will be lost.
  - You are about to drop the column `walkInCustomerId` on the `booking` table. All the data in the column will be lost.
  - You are about to drop the `walk_in_customer` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `profileId` to the `booking` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `booking` DROP FOREIGN KEY `booking_userId_fkey`;

-- DropForeignKey
ALTER TABLE `booking` DROP FOREIGN KEY `booking_walkInCustomerId_fkey`;

-- DropIndex
DROP INDEX `booking_userId_fkey` ON `booking`;

-- DropIndex
DROP INDEX `booking_walkInCustomerId_idx` ON `booking`;

-- AlterTable
ALTER TABLE `booking` DROP COLUMN `userId`,
    DROP COLUMN `walkInCustomerId`,
    ADD COLUMN `profileId` VARCHAR(191) NOT NULL;

-- AlterTable
ALTER TABLE `profile` ADD COLUMN `groupId` INTEGER NULL,
    MODIFY `userId` VARCHAR(191) NULL,
    MODIFY `email` VARCHAR(191) NULL;

-- DropTable
DROP TABLE `walk_in_customer`;

-- CreateIndex
CREATE INDEX `booking_profileId_idx` ON `booking`(`profileId`);

-- AddForeignKey
ALTER TABLE `profile` ADD CONSTRAINT `profile_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `auth_group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `profile`(`uuid`) ON DELETE RESTRICT ON UPDATE CASCADE;
