CREATE TABLE `Feedback` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `role` ENUM('ADMIN','SUPER_ADMIN','KEPSEK','KURIKULUM','GURU','SISWA') NOT NULL,
  `kategori` VARCHAR(191) NOT NULL,
  `pesan` TEXT NOT NULL,
  `status` ENUM('BARU','DIPROSES','SELESAI') NOT NULL DEFAULT 'BARU',
  `adminReply` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `Feedback_status_idx`(`status`),
  INDEX `Feedback_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Feedback`
  ADD CONSTRAINT `Feedback_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
