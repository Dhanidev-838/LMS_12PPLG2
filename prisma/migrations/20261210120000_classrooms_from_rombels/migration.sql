ALTER TABLE `KelasReferensi`
  ADD COLUMN `rombel` VARCHAR(191) NULL;

UPDATE `KelasReferensi`
SET `rombel` = SUBSTRING_INDEX(TRIM(`label`), ' ', -1)
WHERE `tingkat` IS NOT NULL
  AND TRIM(`label`) <> '';

ALTER TABLE `Kelas`
  ADD COLUMN `kelasReferensiId` VARCHAR(191) NULL;

UPDATE `Kelas` AS kelas
JOIN (
  SELECT MIN(kelas_lama.`id`) AS `kelasId`, referensi.`id` AS `referensiId`
  FROM `Kelas` AS kelas_lama
  JOIN `KelasReferensi` AS referensi
    ON LOWER(TRIM(kelas_lama.`judul`)) = LOWER(TRIM(referensi.`label`))
  GROUP BY referensi.`id`
) AS pencocokan
  ON kelas.`id` = pencocokan.`kelasId`
SET kelas.`kelasReferensiId` = pencocokan.`referensiId`;

CREATE UNIQUE INDEX `Kelas_kelasReferensiId_key`
  ON `Kelas`(`kelasReferensiId`);

ALTER TABLE `Kelas`
  ADD CONSTRAINT `Kelas_kelasReferensiId_fkey`
  FOREIGN KEY (`kelasReferensiId`) REFERENCES `KelasReferensi`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

INSERT IGNORE INTO `KelasSiswa` (`id`, `kelasId`, `siswaId`)
SELECT UUID(), kelas.`id`, siswa.`id`
FROM `Kelas` AS kelas
JOIN `User` AS siswa
  ON siswa.`role` = 'SISWA'
  AND siswa.`kelasReferensiId` = kelas.`kelasReferensiId`
WHERE kelas.`kelasReferensiId` IS NOT NULL;
