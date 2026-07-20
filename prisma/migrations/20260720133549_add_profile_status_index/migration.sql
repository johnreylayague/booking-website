-- RedefineIndex
CREATE INDEX `profile_profileStatusId_idx` ON `profile`(`profileStatusId`);
DROP INDEX `profile_profileStatusId_fkey` ON `profile`;
