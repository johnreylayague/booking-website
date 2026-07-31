-- =============================================================
-- RBAC + Page tables: id (UUID) → id (INT autoincrement) + uuid (VARCHAR UNIQUE)
--
-- Conformance with the rest of the codebase (SportType, Venue, Court, Profile, etc.):
--   id   Int        @id @default(autoincrement())
--   uuid String     @unique @default(uuid())
--
-- Order matters:
--   A. Drop FK constraints (so we can drop parent PKs and modify FK columns).
--   B. For each parent table: backfill old id → uuid, swap PK to INT autoincrement.
--   C. For each FK column: backfill the old UUID value to the new INT id via uuid join,
--      then MODIFY the column type to INT.
--   D. Re-add FK constraints now that types match.
-- =============================================================

-- =============================================================
-- Phase A: Drop FK constraints
-- =============================================================
ALTER TABLE `auth_user_group` DROP FOREIGN KEY `auth_user_group_groupId_fkey`;
ALTER TABLE `auth_group_role` DROP FOREIGN KEY `auth_group_role_groupId_fkey`;
ALTER TABLE `auth_group_role` DROP FOREIGN KEY `auth_group_role_roleId_fkey`;
ALTER TABLE `auth_user_role` DROP FOREIGN KEY `auth_user_role_roleId_fkey`;
ALTER TABLE `auth_role_permission` DROP FOREIGN KEY `auth_role_permission_roleId_fkey`;
ALTER TABLE `auth_role_permission` DROP FOREIGN KEY `auth_role_permission_permissionId_fkey`;
ALTER TABLE `page` DROP FOREIGN KEY `page_parentId_fkey`;
ALTER TABLE `page` DROP FOREIGN KEY `page_requiredGroupId_fkey`;
ALTER TABLE `page` DROP FOREIGN KEY `page_requiredPermissionId_fkey`;

-- =============================================================
-- Phase B: Swap parent PKs (id UUID → id INT autoincrement + uuid UNIQUE)
-- =============================================================

-- auth_group
ALTER TABLE `auth_group` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_group` SET `uuid` = `id`;
ALTER TABLE `auth_group` DROP PRIMARY KEY;
ALTER TABLE `auth_group` DROP COLUMN `id`;
ALTER TABLE `auth_group` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_group` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_group_uuid_key` ON `auth_group`(`uuid`);

-- auth_role
ALTER TABLE `auth_role` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_role` SET `uuid` = `id`;
ALTER TABLE `auth_role` DROP PRIMARY KEY;
ALTER TABLE `auth_role` DROP COLUMN `id`;
ALTER TABLE `auth_role` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_role` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_role_uuid_key` ON `auth_role`(`uuid`);

-- auth_permission
ALTER TABLE `auth_permission` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_permission` SET `uuid` = `id`;
ALTER TABLE `auth_permission` DROP PRIMARY KEY;
ALTER TABLE `auth_permission` DROP COLUMN `id`;
ALTER TABLE `auth_permission` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_permission` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_permission_uuid_key` ON `auth_permission`(`uuid`);

-- page
ALTER TABLE `page` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `page` SET `uuid` = `id`;
ALTER TABLE `page` DROP PRIMARY KEY;
ALTER TABLE `page` DROP COLUMN `id`;
ALTER TABLE `page` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `page` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `page_uuid_key` ON `page`(`uuid`);

-- auth_user_group
ALTER TABLE `auth_user_group` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_user_group` SET `uuid` = `id`;
ALTER TABLE `auth_user_group` DROP PRIMARY KEY;
ALTER TABLE `auth_user_group` DROP COLUMN `id`;
ALTER TABLE `auth_user_group` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_user_group` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_user_group_uuid_key` ON `auth_user_group`(`uuid`);

-- auth_group_role
ALTER TABLE `auth_group_role` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_group_role` SET `uuid` = `id`;
ALTER TABLE `auth_group_role` DROP PRIMARY KEY;
ALTER TABLE `auth_group_role` DROP COLUMN `id`;
ALTER TABLE `auth_group_role` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_group_role` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_group_role_uuid_key` ON `auth_group_role`(`uuid`);

-- auth_user_role
ALTER TABLE `auth_user_role` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_user_role` SET `uuid` = `id`;
ALTER TABLE `auth_user_role` DROP PRIMARY KEY;
ALTER TABLE `auth_user_role` DROP COLUMN `id`;
ALTER TABLE `auth_user_role` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_user_role` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_user_role_uuid_key` ON `auth_user_role`(`uuid`);

-- auth_role_permission
ALTER TABLE `auth_role_permission` ADD COLUMN `uuid` VARCHAR(191) NULL;
UPDATE `auth_role_permission` SET `uuid` = `id`;
ALTER TABLE `auth_role_permission` DROP PRIMARY KEY;
ALTER TABLE `auth_role_permission` DROP COLUMN `id`;
ALTER TABLE `auth_role_permission` ADD COLUMN `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY;
ALTER TABLE `auth_role_permission` MODIFY COLUMN `uuid` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `auth_role_permission_uuid_key` ON `auth_role_permission`(`uuid`);

-- =============================================================
-- Phase C: Backfill FK columns from old UUID to new INT, then change type
-- =============================================================

-- auth_user_group.groupId
UPDATE `auth_user_group` SET `groupId` = (
  SELECT `id` FROM `auth_group` WHERE `uuid` = `auth_user_group`.`groupId`
);
ALTER TABLE `auth_user_group` MODIFY COLUMN `groupId` INT NOT NULL;

-- auth_group_role.groupId
UPDATE `auth_group_role` SET `groupId` = (
  SELECT `id` FROM `auth_group` WHERE `uuid` = `auth_group_role`.`groupId`
);
ALTER TABLE `auth_group_role` MODIFY COLUMN `groupId` INT NOT NULL;

-- auth_group_role.roleId
UPDATE `auth_group_role` SET `roleId` = (
  SELECT `id` FROM `auth_role` WHERE `uuid` = `auth_group_role`.`roleId`
);
ALTER TABLE `auth_group_role` MODIFY COLUMN `roleId` INT NOT NULL;

-- auth_user_role.roleId
UPDATE `auth_user_role` SET `roleId` = (
  SELECT `id` FROM `auth_role` WHERE `uuid` = `auth_user_role`.`roleId`
);
ALTER TABLE `auth_user_role` MODIFY COLUMN `roleId` INT NOT NULL;

-- auth_role_permission.roleId
UPDATE `auth_role_permission` SET `roleId` = (
  SELECT `id` FROM `auth_role` WHERE `uuid` = `auth_role_permission`.`roleId`
);
ALTER TABLE `auth_role_permission` MODIFY COLUMN `roleId` INT NOT NULL;

-- auth_role_permission.permissionId
UPDATE `auth_role_permission` SET `permissionId` = (
  SELECT `id` FROM `auth_permission` WHERE `uuid` = `auth_role_permission`.`permissionId`
);
ALTER TABLE `auth_role_permission` MODIFY COLUMN `permissionId` INT NOT NULL;

-- page.parentId (self-reference)
UPDATE `page` SET `parentId` = (
  SELECT `id` FROM `page` `p2` WHERE `p2`.`uuid` = `page`.`parentId`
)
WHERE `parentId` IS NOT NULL;
ALTER TABLE `page` MODIFY COLUMN `parentId` INT NULL;

-- page.requiredGroupId
UPDATE `page` SET `requiredGroupId` = (
  SELECT `id` FROM `auth_group` WHERE `uuid` = `page`.`requiredGroupId`
)
WHERE `requiredGroupId` IS NOT NULL;
ALTER TABLE `page` MODIFY COLUMN `requiredGroupId` INT NULL;

-- page.requiredPermissionId
UPDATE `page` SET `requiredPermissionId` = (
  SELECT `id` FROM `auth_permission` WHERE `uuid` = `page`.`requiredPermissionId`
)
WHERE `requiredPermissionId` IS NOT NULL;
ALTER TABLE `page` MODIFY COLUMN `requiredPermissionId` INT NULL;

-- =============================================================
-- Phase D: Re-add FK constraints
-- =============================================================
ALTER TABLE `auth_user_group` ADD CONSTRAINT `auth_user_group_groupId_fkey`
  FOREIGN KEY (`groupId`) REFERENCES `auth_group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `auth_group_role` ADD CONSTRAINT `auth_group_role_groupId_fkey`
  FOREIGN KEY (`groupId`) REFERENCES `auth_group`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `auth_group_role` ADD CONSTRAINT `auth_group_role_roleId_fkey`
  FOREIGN KEY (`roleId`) REFERENCES `auth_role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `auth_user_role` ADD CONSTRAINT `auth_user_role_roleId_fkey`
  FOREIGN KEY (`roleId`) REFERENCES `auth_role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `auth_role_permission` ADD CONSTRAINT `auth_role_permission_roleId_fkey`
  FOREIGN KEY (`roleId`) REFERENCES `auth_role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `auth_role_permission` ADD CONSTRAINT `auth_role_permission_permissionId_fkey`
  FOREIGN KEY (`permissionId`) REFERENCES `auth_permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `page` ADD CONSTRAINT `page_parentId_fkey`
  FOREIGN KEY (`parentId`) REFERENCES `page`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `page` ADD CONSTRAINT `page_requiredGroupId_fkey`
  FOREIGN KEY (`requiredGroupId`) REFERENCES `auth_group`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `page` ADD CONSTRAINT `page_requiredPermissionId_fkey`
  FOREIGN KEY (`requiredPermissionId`) REFERENCES `auth_permission`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
