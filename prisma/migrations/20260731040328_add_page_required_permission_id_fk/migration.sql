-- DropForeignKey
ALTER TABLE `page` DROP FOREIGN KEY `page_requiredPermission_fkey`;

-- AlterTable
ALTER TABLE `page` ADD COLUMN `requiredPermissionId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `page_requiredPermissionId_idx` ON `page`(`requiredPermissionId`);

-- AddForeignKey
ALTER TABLE `page` ADD CONSTRAINT `page_requiredPermissionId_fkey` FOREIGN KEY (`requiredPermissionId`) REFERENCES `auth_permission`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
