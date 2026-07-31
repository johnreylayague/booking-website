-- AlterTable
-- Note: page_requiredPermission_fkey was already removed in the prior
-- add_page_required_permission_id_fk migration (Phase 1 of this plan).
DROP INDEX `page_requiredPermission_idx` ON `page`;
ALTER TABLE `page` DROP COLUMN `requiredPermission`;
