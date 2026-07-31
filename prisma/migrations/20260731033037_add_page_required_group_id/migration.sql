-- AlterTable
ALTER TABLE `page` ADD COLUMN `requiredGroupId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `page_requiredGroupId_idx` ON `page`(`requiredGroupId`);

-- CreateIndex
CREATE INDEX `page_requiredPermission_idx` ON `page`(`requiredPermission`);

-- AddForeignKey
ALTER TABLE `page` ADD CONSTRAINT `page_requiredGroupId_fkey` FOREIGN KEY (`requiredGroupId`) REFERENCES `auth_group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page` ADD CONSTRAINT `page_requiredPermission_fkey` FOREIGN KEY (`requiredPermission`) REFERENCES `auth_permission`(`key`) ON DELETE RESTRICT ON UPDATE CASCADE;
