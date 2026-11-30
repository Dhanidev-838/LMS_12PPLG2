-- Manual SQL for the schema migrations not yet applied to TiDB Cloud.
-- Assumes the base schema and SUPER_ADMIN role migration are already applied.
-- Run once against the intended database. These DDL statements are not atomic.

-- 20261121000000_login_aktivitas
CREATE TABLE `LoginAktivitas` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tanggal` DATE NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `LoginAktivitas_userId_tanggal_key`(`userId`, `tanggal`),
  INDEX `LoginAktivitas_tanggal_idx`(`tanggal`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `LoginAktivitas`
  ADD CONSTRAINT `LoginAktivitas_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 20261121010000_materi_mapel
ALTER TABLE `Materi` ADD COLUMN `mapelId` VARCHAR(191) NULL;

CREATE INDEX `Materi_mapelId_idx` ON `Materi`(`mapelId`);

ALTER TABLE `Materi`
  ADD CONSTRAINT `Materi_mapelId_fkey`
  FOREIGN KEY (`mapelId`) REFERENCES `Mapel`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 20261121140000_add_deadline_windows
ALTER TABLE `Tugas`
  ADD COLUMN `publishedAt` DATETIME(3) NULL,
  ADD COLUMN `deadlineAt` DATETIME(3) NULL,
  ADD COLUMN `deadlineDurationMinutes` INTEGER NULL;

ALTER TABLE `Asesmen`
  ADD COLUMN `publishedAt` DATETIME(3) NULL,
  ADD COLUMN `deadlineAt` DATETIME(3) NULL,
  ADD COLUMN `deadlineDurationMinutes` INTEGER NULL;

-- 20261130100000_resource_access_tokens
ALTER TABLE `Materi` ADD COLUMN `accessToken` VARCHAR(32) NULL;
UPDATE `Materi` SET `accessToken` = UPPER(SUBSTRING(SHA2(CONCAT(UUID(), RAND()), 256), 1, 12)) WHERE `accessToken` IS NULL;
ALTER TABLE `Materi` MODIFY `accessToken` VARCHAR(32) NOT NULL;
CREATE UNIQUE INDEX `Materi_accessToken_key` ON `Materi`(`accessToken`);

ALTER TABLE `Tugas` ADD COLUMN `accessToken` VARCHAR(32) NULL;
UPDATE `Tugas` SET `accessToken` = UPPER(SUBSTRING(SHA2(CONCAT(UUID(), RAND()), 256), 1, 12)) WHERE `accessToken` IS NULL;
ALTER TABLE `Tugas` MODIFY `accessToken` VARCHAR(32) NOT NULL;
CREATE UNIQUE INDEX `Tugas_accessToken_key` ON `Tugas`(`accessToken`);

ALTER TABLE `Asesmen` ADD COLUMN `accessToken` VARCHAR(32) NULL;
UPDATE `Asesmen` SET `accessToken` = UPPER(SUBSTRING(SHA2(CONCAT(UUID(), RAND()), 256), 1, 12)) WHERE `accessToken` IS NULL;
ALTER TABLE `Asesmen` MODIFY `accessToken` VARCHAR(32) NOT NULL;
CREATE UNIQUE INDEX `Asesmen_accessToken_key` ON `Asesmen`(`accessToken`);

CREATE TABLE `SiswaMateriAccess` (
  `id` VARCHAR(191) NOT NULL,
  `siswaId` VARCHAR(191) NOT NULL,
  `materiId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `SiswaMateriAccess_siswaId_materiId_key`(`siswaId`, `materiId`),
  INDEX `SiswaMateriAccess_materiId_idx`(`materiId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SiswaTugasAccess` (
  `id` VARCHAR(191) NOT NULL,
  `siswaId` VARCHAR(191) NOT NULL,
  `tugasId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `SiswaTugasAccess_siswaId_tugasId_key`(`siswaId`, `tugasId`),
  INDEX `SiswaTugasAccess_tugasId_idx`(`tugasId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SiswaAsesmenAccess` (
  `id` VARCHAR(191) NOT NULL,
  `siswaId` VARCHAR(191) NOT NULL,
  `asesmenId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `SiswaAsesmenAccess_siswaId_asesmenId_key`(`siswaId`, `asesmenId`),
  INDEX `SiswaAsesmenAccess_asesmenId_idx`(`asesmenId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `SiswaMateriAccess`
  ADD CONSTRAINT `SiswaMateriAccess_siswaId_fkey` FOREIGN KEY (`siswaId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `SiswaMateriAccess_materiId_fkey` FOREIGN KEY (`materiId`) REFERENCES `Materi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `SiswaTugasAccess`
  ADD CONSTRAINT `SiswaTugasAccess_siswaId_fkey` FOREIGN KEY (`siswaId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `SiswaTugasAccess_tugasId_fkey` FOREIGN KEY (`tugasId`) REFERENCES `Tugas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `SiswaAsesmenAccess`
  ADD CONSTRAINT `SiswaAsesmenAccess_siswaId_fkey` FOREIGN KEY (`siswaId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `SiswaAsesmenAccess_asesmenId_fkey` FOREIGN KEY (`asesmenId`) REFERENCES `Asesmen`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
