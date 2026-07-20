-- CreateTable
CREATE TABLE `sport_type` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,

    UNIQUE INDEX `sport_type_uuid_key`(`uuid`),
    UNIQUE INDEX `sport_type_name_key`(`name`),
    INDEX `sport_type_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `venue` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `address` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `coordinates` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `venue_uuid_key`(`uuid`),
    INDEX `venue_location_idx`(`location`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `court` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `venueId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `sportTypeId` INTEGER NOT NULL,
    `description` VARCHAR(191) NULL,
    `images` JSON NOT NULL,
    `pricePerHour` DECIMAL(12, 2) NOT NULL,
    `amenities` JSON NOT NULL,
    `rules` JSON NOT NULL,
    `rating` DECIMAL(3, 2) NOT NULL DEFAULT 0,
    `reviewCount` INTEGER NOT NULL DEFAULT 0,
    `location` VARCHAR(191) NOT NULL,
    `coordinates` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `court_uuid_key`(`uuid`),
    INDEX `court_venueId_idx`(`venueId`),
    INDEX `court_sportTypeId_idx`(`sportTypeId`),
    INDEX `court_location_idx`(`location`),
    INDEX `court_pricePerHour_idx`(`pricePerHour`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `operating_hours` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `courtId` INTEGER NOT NULL,
    `dayOfWeek` INTEGER NOT NULL,
    `openTime` TIME NOT NULL,
    `closeTime` TIME NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `operating_hours_uuid_key`(`uuid`),
    INDEX `operating_hours_courtId_idx`(`courtId`),
    UNIQUE INDEX `operating_hours_courtId_dayOfWeek_key`(`courtId`, `dayOfWeek`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blocked_slot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `uuid` VARCHAR(191) NOT NULL,
    `courtId` INTEGER NOT NULL,
    `date` DATE NOT NULL,
    `time` TIME NOT NULL,
    `reason` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `blocked_slot_uuid_key`(`uuid`),
    INDEX `blocked_slot_courtId_idx`(`courtId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `court` ADD CONSTRAINT `court_venueId_fkey` FOREIGN KEY (`venueId`) REFERENCES `venue`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `court` ADD CONSTRAINT `court_sportTypeId_fkey` FOREIGN KEY (`sportTypeId`) REFERENCES `sport_type`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `operating_hours` ADD CONSTRAINT `operating_hours_courtId_fkey` FOREIGN KEY (`courtId`) REFERENCES `court`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blocked_slot` ADD CONSTRAINT `blocked_slot_courtId_fkey` FOREIGN KEY (`courtId`) REFERENCES `court`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
