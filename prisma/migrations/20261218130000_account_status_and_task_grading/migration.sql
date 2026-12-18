ALTER TABLE `User`
  ADD COLUMN `accountStatus` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN `sessionVersion` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `TugasSubmission`
  ADD COLUMN `nilai` DOUBLE NULL,
  ADD COLUMN `feedback` TEXT NULL,
  ADD COLUMN `dinilaiAt` DATETIME(3) NULL,
  ADD COLUMN `dinilaiById` VARCHAR(191) NULL;

CREATE INDEX `TugasSubmission_dinilaiById_idx` ON `TugasSubmission`(`dinilaiById`);

ALTER TABLE `TugasSubmission`
  ADD CONSTRAINT `TugasSubmission_dinilaiById_fkey`
  FOREIGN KEY (`dinilaiById`) REFERENCES `User`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
