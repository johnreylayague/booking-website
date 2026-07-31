/*
  Warnings:

  - You are about to drop the column `requiredGroupId` on the `page` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `page` DROP FOREIGN KEY `page_requiredGroupId_fkey`;

-- DropIndex
DROP INDEX `page_requiredGroupId_idx` ON `page`;

-- AlterTable
ALTER TABLE `page` DROP COLUMN `requiredGroupId`;
