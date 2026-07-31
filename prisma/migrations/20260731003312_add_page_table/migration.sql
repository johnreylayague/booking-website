-- CreateTable
CREATE TABLE `page` (
    `id` VARCHAR(191) NOT NULL,
    `pathPattern` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `requiredPermission` VARCHAR(191) NULL,
    `requiredUserKind` VARCHAR(191) NULL,
    `routeType` ENUM('UI', 'API') NOT NULL DEFAULT 'UI',
    `parentId` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `page_pathPattern_key`(`pathPattern`),
    INDEX `page_parentId_idx`(`parentId`),
    INDEX `page_sortOrder_idx`(`sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `page` ADD CONSTRAINT `page_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `page`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
