/*
  Warnings:

  - Made the column `idempotencyKey` on table `booking` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE `booking` MODIFY `idempotencyKey` VARCHAR(191) NOT NULL;
